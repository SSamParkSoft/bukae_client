'use client'

import { useCallback, useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import Link from 'next/link'
import type { SessionBootstrapStatus } from '@/store/useAuthStore'
import { ArrowUpRight, X } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import {
  FEEDBACK_AREAS,
  FEEDBACK_CATEGORIES,
  FEEDBACK_MESSAGE_LIMIT,
  feedbackMessageLength,
  feedbackNeedsMessage,
  type FeedbackArea,
  type FeedbackCategory,
  type FeedbackSourcePage,
} from '@/lib/types/domain/feedback'
import type { FeedbackOutboxItem } from '@/lib/storage/feedbackOutbox'
import { useFeedbackOutbox } from '../state/FeedbackOutboxProvider'
import styles from './FeedbackDialog.module.css'

const categories = Object.keys(FEEDBACK_CATEGORIES) as FeedbackCategory[]
const availableAreas = Object.keys(FEEDBACK_AREAS) as FeedbackArea[]

function RequiredMark() {
  return <><span className={styles.star} aria-hidden="true">*</span><span className="sr-only">필수</span></>
}

interface FeedbackDialogProps {
  access: SessionBootstrapStatus
  sourcePage: FeedbackSourcePage
  initialItemKey?: string
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}

export function FeedbackDialog({ access, sourcePage, initialItemKey, onClose, returnFocusRef }: FeedbackDialogProps) {
  const outbox = useFeedbackOutbox()
  const [selectedKey, setSelectedKey] = useState(initialItemKey)
  const busyRef = useRef(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const reducedMotion = useReducedMotion()
  const handleClose = useCallback(() => {
    if (!busyRef.current) onClose()
  }, [onClose])
  const dialogRef = useDialogFocus({
    open: true,
    onClose: handleClose,
    returnFocusRef,
    initialFocusRef: closeButton,
    inertBackground: true,
  })

  const selected = outbox?.items.find((item) => item.requestKey === selectedKey)
  const focusHeading = () => closeButton.current?.focus()
  return (
    <ModalPortal>
      <motion.div
        className={styles.overlay}
        onClick={(event) => { if (event.target === event.currentTarget) handleClose() }}
        initial={false}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.18 }}
      >
        <motion.div
          ref={dialogRef}
          className={styles.panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          exit={reducedMotion ? undefined : { x: 12, y: 18, scale: 0.98 }}
          transition={{ duration: 0.18, ease: 'easeIn' }}
        >
          <header className={styles.header}>
            <div>
              <span className={styles.eyebrow}>BUKAE · FEEDBACK</span>
              <h2 id={titleId}>여러분의 한마디가 큰 힘이 돼요</h2>
              <p id={descriptionId}>시간 내어 나눠주시는 의견,<br />더 나은 부캐를 만드는 데 소중히 참고할게요.</p>
            </div>
            <button ref={closeButton} className={styles.close} type="button" aria-label="폼 닫기" onClick={handleClose}>
              <X size={19} aria-hidden="true" />
            </button>
          </header>
          {access === 'authenticated' && outbox ? (
            <>
              {outbox.accepted && !selected ? <p className={styles.accepted}>최근 보낸 의견이 접수됐어요.</p> : null}
              {outbox.items.length > 0 && !selected ? (
                <div className={styles.saved}>
                  <p>이 기기에 보관 중인 의견</p>
                  <ul>
                    {outbox.items.map((item) => (
                      <li key={item.requestKey}>
                        <span>{FEEDBACK_CATEGORIES[item.payload.category]}</span>
                        <button className={styles.textAction} type="button" onClick={() => {
                          setSelectedKey(item.requestKey)
                          focusHeading()
                        }}>
                          {item.blocked === 'invalid' ? '내용 수정' : '내용 확인'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <FeedbackFields
                key={selected?.requestKey ?? 'new'}
                sourcePage={sourcePage}
                item={selected}
                busyRef={busyRef}
                onSaved={() => {
                  // A local write can finish after an account change replaced this dialog.
                  if (closeButton.current) onClose()
                }}
                onBack={() => { setSelectedKey(undefined); focusHeading() }}
              />
            </>
          ) : (
            <div className={styles.footer}>
              <p role="status">{access === 'checking' ? '로그인 상태를 확인하고 있어요.'
                : access === 'guest' ? '로그인하면 의견을 보낼 수 있어요.'
                : '지금은 로그인 상태를 확인할 수 없어요.'}</p>
              {access === 'guest' && <Link href="/login" prefetch={false} className={styles.submit}>로그인하기</Link>}
              {access === 'unavailable' && (
                <button type="button" className={styles.submit} onClick={() => window.location.reload()}>다시 시도</button>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </ModalPortal>
  )
}

function FeedbackFields({ sourcePage, item, busyRef, onSaved, onBack }: {
  sourcePage: FeedbackSourcePage
  item?: FeedbackOutboxItem
  busyRef: RefObject<boolean>
  onSaved: () => void
  onBack: () => void
}) {
  const outbox = useFeedbackOutbox()
  const [category, setCategory] = useState<FeedbackCategory | null>(item?.payload.category ?? null)
  const [areas, setAreas] = useState<FeedbackArea[]>(item?.payload.areas ?? [])
  const [message, setMessage] = useState(item?.payload.message ?? '')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const messageId = useId()
  const messageHintId = useId()
  const messageErrorId = useId()
  const messageRequired = feedbackNeedsMessage(category, areas)
  const messageLength = feedbackMessageLength(message)
  const normalizedMessage = message.normalize('NFC').trim()
  const messageError = messageLength > FEEDBACK_MESSAGE_LIMIT
    ? `${FEEDBACK_MESSAGE_LIMIT}자 이내로 줄여주세요.`
    : /[\x00\uD800-\uDFFF]/u.test(message) ? '지원되지 않는 문자를 지워주세요.' : ''
  const readOnly = Boolean(item && item.blocked !== 'invalid')
  const canSend = !readOnly && category !== null && areas.length > 0 &&
    (!messageRequired || normalizedMessage.length > 0) && !messageError
  const canRetry = item && !item.blocked && outbox?.sending !== item.requestKey &&
    (item.retryAfter ?? 0) <= (outbox?.now ?? 0)
  const itemMessage = item?.blocked === 'invalid'
    ? '전달하지 못한 의견이에요. 내용을 확인하고 다시 보내주세요.'
    : item?.blocked === 'auth' || item?.blocked === 'session'
      ? '작성한 계정으로 다시 로그인하면 전송을 다시 시도해요.'
      : '아직 접수되지 않아 이 기기에 보관 중이에요.'

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!outbox || !category || !canSend || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setLocalError('')
    try {
      await outbox.save({
        category,
        areas,
        message: normalizedMessage || null,
        sourcePage: item?.payload.sourcePage ?? sourcePage,
      }, item?.requestKey)
      onSaved()
    } catch {
      setLocalError('이 기기에 의견을 보관하지 못했어요. 다시 시도해 주세요.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const actOnItem = async (action: 'retry' | 'remove') => {
    if (!outbox || !item || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setLocalError('')
    try {
      await outbox[action](item)
      onBack()
    } catch {
      setLocalError('이 기기의 보관 상태를 변경하지 못했어요. 다시 시도해 주세요.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <form className={styles.form} noValidate onSubmit={(event) => void save(event)}>
      {item ? (
        <div className={styles.itemHeader}>
          <p>{itemMessage}</p>
          <button type="button" className={styles.textAction} disabled={busy} onClick={onBack}>새 의견 쓰기</button>
        </div>
      ) : null}
      <fieldset disabled={busy || readOnly}>
        <legend>어떤 의견인가요? <RequiredMark /></legend>
        <div className={styles.types}>
          {categories.map((value) => (
            <label key={value}>
              <input type="radio" name="feedback-category" required value={value} checked={category === value}
                onChange={() => setCategory(value)} />
              <span>{FEEDBACK_CATEGORIES[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={busy || readOnly}>
        <legend>어떤 기능에 관한 의견인가요? <RequiredMark /><span className={styles.hint}>복수 선택 가능</span></legend>
        <div className={styles.areas}>
          {availableAreas.map((value) => (
            <label key={value}>
              <input type="checkbox" value={value} checked={areas.includes(value)}
                onChange={(event) => setAreas((previous) => event.target.checked
                  ? [...previous, value]
                  : previous.filter((area) => area !== value))} />
              {FEEDBACK_AREAS[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={messageId} className={styles.messageLabel}>
          조금 더 알려주세요 {messageRequired ? <RequiredMark /> : <span className={styles.hint}>선택</span>}
        </label>
        <textarea id={messageId} rows={3} required={messageRequired} disabled={busy} readOnly={readOnly}
          aria-describedby={messageError ? `${messageHintId} ${messageErrorId}` : messageHintId}
          aria-invalid={Boolean(messageError)}
          placeholder="예: 분석 결과에서 복사 버튼을 눌러도 반응이 없어요."
          value={message} onChange={(event) => setMessage(event.target.value)} />
        <div className={styles.meta} id={messageHintId}>
          <span>이메일·전화번호 등 개인정보는 적지 마세요.</span>
          <span>{messageLength} / {FEEDBACK_MESSAGE_LIMIT}</span>
        </div>
        {messageError ? <p className={styles.error} id={messageErrorId} role="alert">{messageError}</p> : null}
      </div>
      {localError ? <p className={styles.error} role="alert">{localError}</p> : null}
      <footer className={styles.footer}>
        {!readOnly ? (
          <>
            <p>{messageRequired ? '기타 의견을 짧게 설명해주세요.' : '선택만으로도 보낼 수 있어요.'}</p>
            <button className={styles.submit} type="submit" disabled={!canSend || busy}>
              의견 보내기 <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </>
        ) : null}
        {canRetry ? <button type="button" className={styles.submit} disabled={busy} onClick={() => void actOnItem('retry')}>다시 시도</button> : null}
        {item ? (
          <button type="button" className={styles.textAction} disabled={busy || outbox?.sending === item.requestKey}
            onClick={() => void actOnItem('remove')}>기기에서 삭제</button>
        ) : null}
      </footer>
    </form>
  )
}
