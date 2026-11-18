'use client'

import { useCallback, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence } from 'framer-motion'
import { Heart, MessageSquareText } from 'lucide-react'
import { FeedbackDialog } from '@/features/feedback/ui/FeedbackDialog'
import { useFeedbackOutbox } from '@/features/feedback/state/FeedbackOutboxProvider'
import { FeedbackFormButton } from '@/components/feedback/FeedbackFormButton'
import { NATIVE_FEEDBACK_ENABLED } from '@/lib/config/feedback'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'
import type { CurrentUser } from '@/lib/services/auth'
import { feedbackSourcePage } from '@/lib/types/domain/feedback'

export function FeedbackButton({ user }: { user: CurrentUser | null }) {
  return NATIVE_FEEDBACK_ENABLED ? <NativeFeedbackButton user={user} /> : <LegacyFeedbackButton user={user} />
}

function LegacyFeedbackButton({ user }: { user: CurrentUser | null }) {
  const href = useFeedbackUrl({ user })
  return <FeedbackFormButton href={href} label="피드백 남기기" title="피드백 남기기" />
}

function NativeFeedbackButton({ user }: { user: CurrentUser | null }) {
  const outbox = useFeedbackOutbox()

  // Opening only reads the session already being resolved by AuthSessionBootstrap.
  const access = outbox?.access === 'authenticated' && (!outbox.userId || user?.id !== outbox.userId)
    ? 'unavailable'
    : outbox?.access ?? 'unavailable'
  const ownerKey = access === 'authenticated' ? `${outbox?.generation}:${outbox?.userId}` : 'public'
  const pathname = usePathname()
  const button = useRef<HTMLButtonElement>(null)
  const [dialog, setDialog] = useState<{ itemKey?: string }>()
  const [closingOwner, setClosingOwner] = useState<string>()
  const close = useCallback(() => {
    setClosingOwner(ownerKey)
    setDialog(undefined)
  }, [ownerKey])
  const newest = access === 'authenticated' ? outbox?.items.at(-1) : undefined
  const delivering = newest && outbox?.sending === newest.requestKey && !outbox.delayed
  const title = newest
    ? delivering ? '함께해 주셔서 고마워요' : '의견은 이 기기에 보관했어요'
    : '소중한 의견을 접수했어요'
  let detail = '더 나은 부캐를 만드는 데 큰 힘이 됩니다.'
  if (newest) {
    if (delivering) detail = '의견을 전달하고 있어요. 편하게 둘러보세요.'
    else if (newest.blocked === 'invalid') detail = '아직 접수되지 않았어요. 내용을 확인해 주세요.'
    else if (newest.blocked === 'auth' || newest.blocked === 'session') detail = '아직 접수되지 않았어요. 같은 계정으로 다시 로그인해 주세요.'
    else if (newest.nextRetryAt === null) detail = '아직 접수되지 않았어요. 내용을 확인하고 다시 시도해 주세요.'
    else detail = '아직 접수되지 않았어요. 연결되면 다시 시도할게요.'
  }
  const showNotice = access === 'authenticated' && !dialog && closingOwner !== ownerKey && (newest || outbox?.showReceipt)

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-highlight text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        aria-label="피드백 남기기"
        aria-haspopup="dialog"
        aria-expanded={Boolean(dialog)}
        onClick={() => { setClosingOwner(undefined); setDialog({}) }}
      >
        <MessageSquareText size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      <div hidden={!showNotice} className="absolute bottom-[calc(100%+3.75rem)] right-0 w-[min(20rem,calc(100vw-2.5rem))] rounded-[18px] border border-white/15 bg-brand p-4 shadow-[0_8px_32px_rgba(0,0,0,.4)]">
        <div className="flex items-start gap-3">
          <span className="grid size-[38px] shrink-0 place-items-center rounded-xl bg-highlight/10 text-highlight">
            <Heart size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div role="status" aria-live="polite" aria-atomic="true">
              {showNotice ? (
                <>
                  <p className="text-[15px] font-medium text-white">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/65">{detail}</p>
                </>
              ) : null}
            </div>
            {newest && !delivering ? (
              <button type="button" className="mt-2 cursor-pointer text-xs text-highlight underline focus-visible:outline-2"
                onClick={() => setDialog({ itemKey: newest.requestKey })}>
                {newest.blocked === 'invalid' ? '내용 수정' : '내용 확인'}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <AnimatePresence key={ownerKey} onExitComplete={() => setClosingOwner(undefined)}>
        {dialog ? (
          <FeedbackDialog key="feedback" access={access} sourcePage={feedbackSourcePage(pathname)} initialItemKey={dialog.itemKey}
            onClose={close} returnFocusRef={button} />
        ) : null}
      </AnimatePresence>
    </div>
  )
}
