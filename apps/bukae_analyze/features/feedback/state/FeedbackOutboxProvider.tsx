'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { NATIVE_FEEDBACK_ENABLED } from '@/lib/config/feedback'
import { feedbackRetrySchedule, submitFeedback } from '@/lib/services/feedback'
import {
  FEEDBACK_OUTBOX_CHANNEL,
  addFeedbackOutboxItem,
  isFeedbackWithdrawalPending,
  readFeedbackOutbox,
  removeFeedbackOutboxItem,
  retryFeedbackWithdrawalCleanup,
  updateFeedbackOutboxItem,
  type FeedbackOutboxItem,
} from '@/lib/storage/feedbackOutbox'
import type { FeedbackPayload } from '@/lib/types/domain/feedback'
import { useAuthStore, type SessionBootstrapStatus } from '@/store/useAuthStore'

const SEND_TIMEOUT_MS = 20_000
const SHOW_DELAY_MS = 2_500
const RECEIPT_DURATION_MS = 7_000

interface QueueStatus {
  items: FeedbackOutboxItem[]
  sending: string | null
  delayed: boolean
  accepted: boolean
  showReceipt: boolean
  now: number
}

interface FeedbackOutboxState extends QueueStatus {
  access: SessionBootstrapStatus
  userId: string | null
  generation: number
  save: (payload: FeedbackPayload, replaceKey?: string) => Promise<void>
  retry: (item: FeedbackOutboxItem) => Promise<void>
  remove: (item: FeedbackOutboxItem) => Promise<void>
}

const emptyStatus: QueueStatus = {
  items: [], sending: null, delayed: false, accepted: false, showReceipt: false, now: 0,
}
const FeedbackOutboxContext = createContext<FeedbackOutboxState | null>(null)

export function useFeedbackOutbox() {
  return useContext(FeedbackOutboxContext)
}

export function FeedbackOutboxProvider({ children }: { children: ReactNode }) {
  const generation = useAuthStore((state) => state.sessionGeneration)
  const bootstrapStatus = useAuthStore((state) => state.sessionBootstrapStatus)
  const storeUserId = useAuthStore((state) => state.sessionInvalidated ? null : state.user?.id ?? null)
  const [sessionNotice, setSessionNotice] = useState<{ generation: number; userId: string | null }>()
  const sessionNoticeRef = useRef<typeof sessionNotice>(undefined)
  const accountChanged = sessionNotice?.generation === generation && sessionNotice.userId !== storeUserId
  const access = accountChanged ? (sessionNotice.userId ? 'unavailable' : 'guest') : bootstrapStatus
  const userId = NATIVE_FEEDBACK_ENABLED && access === 'authenticated' ? storeUserId : null
  const [snapshot, setSnapshot] = useState<{ userId: string; generation: number; status: QueueStatus }>()
  const wakeRef = useRef<() => void>(() => {})
  const abortRef = useRef<() => void>(() => {})

  useEffect(() => {
    void retryFeedbackWithdrawalCleanup()
    if (!NATIVE_FEEDBACK_ENABLED || typeof BroadcastChannel === 'undefined') return
    let channel: BroadcastChannel
    try {
      channel = new BroadcastChannel(FEEDBACK_OUTBOX_CHANNEL)
    } catch {
      return
    }
    // Cookies are shared between tabs even though their Zustand stores are independent.
    // Hide the stale tab's feedback until its own session reloads or is replaced.
    channel.onmessage = ({ data }) => {
      if (data === 'changed') {
        wakeRef.current()
        return
      }
      const state = useAuthStore.getState()
      if (data?.kind !== 'session') return
      const notice = { generation: state.sessionGeneration, userId: data.userId ?? null }
      sessionNoticeRef.current = notice
      abortRef.current()
      setSessionNotice(notice)
    }
    const unsubscribe = useAuthStore.subscribe((next, previous) => {
      if (next.sessionGeneration !== previous.sessionGeneration) {
        channel.postMessage({ kind: 'session', userId: next.user?.id ?? null })
      }
    })
    return () => {
      unsubscribe()
      channel.close()
    }
  }, [])

  const isCurrentOwner = (owner: string, session: number) => {
    const current = useAuthStore.getState()
    const notice = sessionNoticeRef.current
    return current.sessionBootstrapStatus === 'authenticated' && !current.sessionInvalidated && current.user?.id === owner &&
      current.sessionGeneration === session && (notice?.generation !== session || notice.userId === owner) &&
      !isFeedbackWithdrawalPending(owner)
  }

  useEffect(() => {
    if (!userId) return

    let stopped = false
    let running = false
    let wakeRequested = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let receiptTimer: ReturnType<typeof setTimeout> | undefined
    let delivery: AbortController | undefined
    const authHold = new Map<string, 'auth' | 'session'>()
    const accepted = new Set<string>()
    let items: FeedbackOutboxItem[] = []
    let sending: string | null = null
    let delayed = false
    let lastReceipt = 0

    const current = () => !stopped && isCurrentOwner(userId, generation)
    const publish = () => {
      if (!current()) return
      const now = Date.now()
      setSnapshot({
        userId, generation, status: {
          items: items.filter((item) => !accepted.has(item.requestKey)),
          sending,
          delayed,
          accepted: lastReceipt > 0,
          showReceipt: lastReceipt + RECEIPT_DURATION_MS > now,
          now,
        },
      })
    }

    const abort = () => {
      if (current()) return
      delivery?.abort()
      clearTimeout(timer)
      clearTimeout(receiptTimer)
    }

    const run = async () => {
      if (!current()) return
      if (running) {
        wakeRequested = true
        return
      }
      running = true
      clearTimeout(timer)
      timer = undefined
      try {
        while (current()) {
          items = (await readFeedbackOutbox(userId)).sort((a, b) => a.createdAt - b.createdAt)
          if (!current()) return
          for (const key of accepted) {
            if (!items.some((item) => item.requestKey === key)) accepted.delete(key)
          }
          publish()
          if (!navigator.onLine) return

          const now = Date.now()
          const retryAfter = Math.max(0, ...items.map((item) => item.retryAfter ?? 0))
          const due = items
            .map((item) => ({
              item,
              at: (item.blocked === 'auth' || item.blocked === 'session') && !authHold.has(item.requestKey)
                ? now : item.nextRetryAt,
            }))
            .filter(({ item, at }) => item.blocked !== 'invalid' && at !== null)
            .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))[0]
          const next = due ? Math.max(due.at ?? 0, retryAfter) : retryAfter
          if (!due || next > now) {
            if (next > now) timer = setTimeout(wake, Math.min(next - now, 2_147_483_647))
            return
          }

          const { item } = due
          delivery = new AbortController()
          const timeout = setTimeout(() => delivery?.abort(), SEND_TIMEOUT_MS)
          const delayNotice = setTimeout(() => {
            delayed = true
            publish()
          }, SHOW_DELAY_MS)
          sending = item.requestKey
          delayed = false
          publish()
          try {
            const attemptedSession = useAuthStore.getState().user
            const outcome = await submitFeedback(item.payload, userId, item.requestKey, delivery.signal)
            if (!current()) return

            if (outcome.kind === 'accepted') {
              accepted.add(item.requestKey)
              lastReceipt = Date.now()
              clearTimeout(receiptTimer)
              receiptTimer = setTimeout(publish, RECEIPT_DURATION_MS)
              // If deletion fails, the persisted key survives and may be replayed.
              await removeFeedbackOutboxItem(userId, item.requestKey)
            } else {
              if (outcome.kind === 'auth' || (outcome.kind === 'session' && attemptedSession === useAuthStore.getState().user)) {
                authHold.set(item.requestKey, outcome.kind)
              }
              await updateFeedbackOutboxItem(
                item, feedbackRetrySchedule(outcome, item.blocked ? 0 : item.retryCount, Date.now()),
                current,
              )
            }
          } finally {
            clearTimeout(timeout)
            clearTimeout(delayNotice)
            delivery = undefined
            sending = null
            delayed = false
            publish()
          }
        }
      } catch {
        // Storage can be temporarily unavailable. Retain known work and reopen the
        // database on the next attempt instead of treating it as a server receipt.
        if (current() && items.length) timer = setTimeout(wake, 5_000)
      } finally {
        running = false
        if (wakeRequested) {
          wakeRequested = false
          wake()
        }
      }
    }
    function wake() {
      void run()
    }
    wakeRef.current = wake
    abortRef.current = abort
    const unsubscribe = useAuthStore.subscribe((next, previous) => {
      abort()
      if (!current() || next.user === previous.user) return
      // A successful foreground renewal can resume a 401 in the same account.
      // A 403 remains held until this owner explicitly starts a new session.
      for (const [key, reason] of authHold) {
        if (reason === 'session') authHold.delete(key)
      }
      wake()
    })
    window.addEventListener('online', wake)
    window.addEventListener('focus', wake)
    wake()
    return () => {
      stopped = true
      abort()
      unsubscribe()
      window.removeEventListener('online', wake)
      window.removeEventListener('focus', wake)
      wakeRef.current = () => {}
      abortRef.current = () => {}
    }
  }, [generation, userId])

  const status = snapshot?.userId === userId && snapshot.generation === generation
    ? snapshot.status
    : emptyStatus

  const assertOwner = () => {
    if (!userId || !isCurrentOwner(userId, generation)) throw new Error('Feedback session changed')
    return userId
  }

  const save = async (payload: FeedbackPayload, replaceKey?: string) => {
    const owner = assertOwner()
    const now = Date.now()
    await addFeedbackOutboxItem({
      schemaVersion: 1,
      userId: owner,
      requestKey: crypto.randomUUID(),
      payload,
      createdAt: now,
      retryCount: 0,
      nextRetryAt: now,
      retryAfter: null,
      blocked: null,
    }, () => isCurrentOwner(owner, generation), replaceKey)
    wakeRef.current()
  }
  const retry = async (item: FeedbackOutboxItem) => {
    const owner = assertOwner()
    const now = Date.now()
    if (item.userId !== owner || item.blocked || (item.retryAfter ?? 0) > now) return
    await updateFeedbackOutboxItem(
      item, { retryCount: 0, nextRetryAt: now, retryAfter: null, blocked: null },
      () => isCurrentOwner(owner, generation),
    )
    wakeRef.current()
  }
  const remove = async (item: FeedbackOutboxItem) => {
    const owner = assertOwner()
    if (item.userId !== owner) return
    await removeFeedbackOutboxItem(owner, item.requestKey)
    wakeRef.current()
  }

  return (
    <FeedbackOutboxContext.Provider value={{ ...status, access, userId, generation, save, retry, remove }}>
      {children}
    </FeedbackOutboxContext.Provider>
  )
}
