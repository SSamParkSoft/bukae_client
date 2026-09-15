'use client'

import Link from 'next/link'
import { ArrowRight, X } from 'lucide-react'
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
}: {
  open: boolean
  title: string
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  layerClassName?: string
}) {
  const titleId = useId()
  const dialogRef = useDialogFocus({ open, onClose, returnFocusRef })

  if (!open) return null

  return (
    <ModalPortal>
      <div className={`fixed inset-0 ${layerClassName} flex items-center justify-center bg-black/70 p-4`}>
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`${styles.card} w-full max-w-[380px] overflow-hidden rounded-2xl p-5`}>
          <span className="inline-flex rounded-full border border-white/20 bg-white/5 px-2.5 py-1 font-12-md text-white/80">PRO</span>
          <button type="button" aria-label="요금제 안내 닫기" onClick={onClose} className="absolute right-4 top-4 inline-flex size-9 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white">
            <X aria-hidden size={18} />
          </button>
          <h2 id={titleId} className="mt-5 font-20-md text-white">{title}</h2>
          <p className="mt-2 font-14-rg leading-6 text-white/60">Pro 구독이 필요한 기능이에요</p>
          <Link href="/pricing" className={`${styles.action} mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 font-14-md text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight`}>
            요금제 확인 <ArrowRight aria-hidden size={17} />
          </Link>
        </div>
      </div>
    </ModalPortal>
  )
}
