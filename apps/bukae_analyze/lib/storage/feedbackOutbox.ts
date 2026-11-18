import type { FeedbackPayload } from '@/lib/types/domain/feedback'

const DB_NAME = 'bukae-feedback'
const STORE_NAME = 'outbox'
const OWNER_INDEX = 'userId'
const WITHDRAWN_STORE = 'withdrawnOwners'
const PENDING_WITHDRAWAL_PREFIX = 'bukae:feedback-withdrawal:'
export const FEEDBACK_OUTBOX_CHANNEL = 'bukae:feedback-outbox'

export interface FeedbackOutboxItem {
  schemaVersion: 1
  userId: string
  requestKey: string
  payload: FeedbackPayload
  createdAt: number
  retryCount: number
  nextRetryAt: number | null
  retryAfter: number | null
  blocked: 'invalid' | 'auth' | 'session' | null
}

function changeInOtherTabs(): void {
  if (typeof BroadcastChannel === 'undefined') return
  // Notifications carry no identity or content. Each tab reloads only its own rows.
  try {
    const channel = new BroadcastChannel(FEEDBACK_OUTBOX_CHANNEL)
    channel.postMessage('changed')
    channel.close()
  } catch {
    // The transaction is already committed. Cross-tab notification is optional.
  }
}

function openOutbox(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    let blocked = false
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE_NAME, { keyPath: 'requestKey' })
      store.createIndex(OWNER_INDEX, 'userId')
      request.result.createObjectStore(WITHDRAWN_STORE)
    }
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      blocked = true
      reject(new Error('Feedback storage upgrade blocked'))
    }
  })
}

async function transact<T>(
  mode: 'readonly' | 'readwrite',
  run: (transaction: IDBTransaction, report: (value: T) => void) => void,
): Promise<T> {
  const connection = await openOutbox()
  try {
    const result = await new Promise<T>((resolve, reject) => {
      // A write is confirmed only after transaction completion, never on request success.
      const transaction = connection.transaction([STORE_NAME, WITHDRAWN_STORE], mode, { durability: 'strict' })
      let value: T
      transaction.oncomplete = () => resolve(value)
      transaction.onabort = () => reject(transaction.error ?? new Error('Feedback storage transaction aborted'))
      run(transaction, (result) => { value = result })
    })
    if (mode === 'readwrite') changeInOtherTabs()
    return result
  } finally {
    connection.close()
  }
}

export function readFeedbackOutbox(userId: string): Promise<FeedbackOutboxItem[]> {
  return transact('readonly', (transaction, report) => {
    const read = transaction.objectStore(STORE_NAME).index(OWNER_INDEX).getAll(userId)
    read.onsuccess = () => report(read.result)
  })
}

export function addFeedbackOutboxItem(
  item: FeedbackOutboxItem,
  isCurrent: () => boolean,
  replaceKey?: string,
): Promise<void> {
  return transact('readwrite', (transaction) => {
    if (!isCurrent()) return transaction.abort()
    const store = transaction.objectStore(STORE_NAME)
    const withdrawn = transaction.objectStore(WITHDRAWN_STORE).get(item.userId)
    withdrawn.onsuccess = () => {
      if (!isCurrent() || withdrawn.result) return transaction.abort()
      if (!replaceKey) {
        store.add(item)
        return
      }

      const read = store.get(replaceKey)
      read.onsuccess = () => {
        const previous: FeedbackOutboxItem | undefined = read.result
        if (!isCurrent() || previous?.userId !== item.userId || previous.blocked !== 'invalid') {
          transaction.abort()
          return
        }
        // The old input remains recoverable if saving the corrected payload fails.
        store.delete(replaceKey)
        store.add(item)
      }
    }
  })
}

export function removeFeedbackOutboxItem(userId: string, requestKey: string): Promise<void> {
  return transact('readwrite', (transaction) => {
    const store = transaction.objectStore(STORE_NAME)
    const read = store.get(requestKey)
    read.onsuccess = () => {
      if (read.result?.userId === userId) store.delete(requestKey)
    }
  })
}

export function updateFeedbackOutboxItem(
  item: FeedbackOutboxItem,
  schedule: Pick<FeedbackOutboxItem, 'retryCount' | 'nextRetryAt' | 'retryAfter' | 'blocked'>,
  isCurrent: () => boolean,
): Promise<void> {
  return transact('readwrite', (transaction) => {
    const store = transaction.objectStore(STORE_NAME)
    const read = store.get(item.requestKey)
    read.onsuccess = () => {
      const current: FeedbackOutboxItem | undefined = read.result
      // A concurrent ACK, explicit deletion, or newer schedule must win over stale retry results.
      if (!isCurrent() || !current || current.userId !== item.userId ||
        current.retryCount !== item.retryCount || current.nextRetryAt !== item.nextRetryAt ||
        current.retryAfter !== item.retryAfter || current.blocked !== item.blocked) return
      store.put({ ...current, ...schedule })
    }
  })
}

function clearFeedbackOutbox(userId: string): Promise<void> {
  return transact('readwrite', (transaction) => {
    // A stale tab cannot recreate deleted payloads after this transaction commits.
    transaction.objectStore(WITHDRAWN_STORE).put(true, userId)
    const store = transaction.objectStore(STORE_NAME)
    const cursor = store.index(OWNER_INDEX).openKeyCursor(userId)
    cursor.onsuccess = () => {
      if (!cursor.result) return
      store.delete(cursor.result.primaryKey)
      cursor.result.continue()
    }
  })
}

export function isFeedbackWithdrawalPending(userId: string): boolean {
  try {
    return localStorage.getItem(PENDING_WITHDRAWAL_PREFIX + userId) !== null
  } catch {
    return false
  }
}

export async function cleanupWithdrawnFeedback(userId: string): Promise<void> {
  const key = PENDING_WITHDRAWAL_PREFIX + userId
  try {
    // Keep a retry marker when IndexedDB is unavailable during account withdrawal.
    localStorage.setItem(key, '1')
  } catch {
    // IndexedDB cleanup can still succeed independently of localStorage.
  }
  await clearFeedbackOutbox(userId)
  try {
    localStorage.removeItem(key)
  } catch {
    // Replaying the cleanup is safe.
  }
}

export async function retryFeedbackWithdrawalCleanup(): Promise<void> {
  let owners: string[]
  try {
    owners = Object.keys(localStorage)
      .filter((key) => key.startsWith(PENDING_WITHDRAWAL_PREFIX))
      .map((key) => key.slice(PENDING_WITHDRAWAL_PREFIX.length))
  } catch {
    return
  }
  await Promise.allSettled(owners.map(cleanupWithdrawnFeedback))
}
