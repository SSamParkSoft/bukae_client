'use client'

import Link from 'next/link'
import { Crown, X } from 'lucide-react'
import { useId, type RefObject } from 'react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import styles from './ProFeatureDialog.module.css'

export function ProFeatureDialog({
  open,
  title,
  onClose,
  returnFocusRef,
  layerClassName = 'z-[90]',
  dismissOnBackdrop = false,
}: {
  open: boolean
  title: string
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  layerClassName?: string
  dismissOnBackdrop?: boolean
}) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useDialogFocus({ open, onClose, returnFocusRef, inertBackground: true })

  if (!open) return null

  return (
    <ModalPortal>
      <div className={`fixed inset-0 ${layerClassName} flex items-end justify-center bg-brand/70 backdrop-blur-[7px] sm:items-center sm:p-6`} onMouseDown={(event) => { if (dismissOnBackdrop && event.target === event.currentTarget) onClose() }}>
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className={`${styles.card} w-full max-w-[460px] max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-t-[20px] p-6 pt-8 sm:rounded-2xl sm:p-8`}>
          <span aria-hidden className="absolute left-1/2 top-2.5 h-1 w-9 -translate-x-1/2 rounded-full bg-white/15 sm:hidden" />
          <div className="mb-6 flex size-14 items-center justify-center rounded-full border border-white/10 bg-white/5 text-highlight"><Crown aria-hidden size={28} strokeWidth={1.6} /></div>
          <button type="button" aria-label="요금제 안내 닫기" onClick={onClose} className="absolute right-4 top-4 inline-flex size-9 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white">
            <X aria-hidden size={18} />
          </button>
          <h2 id={titleId} className="font-24-md text-white">{title}</h2>
          <p id={descriptionId} className="mt-3 font-14-rg leading-6 text-white/60">{title.includes('Beta') ? '계속 이용하려면 요금제와 제공 기능을 확인해 보세요.' : '이 기능은 Pro 구독으로 이용할 수 있어요. 요금제와 제공 기능을 확인해 보세요.'}</p>
          <div className="mt-8 flex gap-3">
            <Link href="/pricing" className={`${styles.action} inline-flex h-11 flex-1 items-center justify-center rounded-lg px-4 font-14-md text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight`}>요금제 확인</Link>
            <button type="button" onClick={onClose} className="h-11 flex-1 rounded-lg border border-white/15 bg-white/5 px-4 font-14-md text-white hover:bg-white/10">닫기</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
