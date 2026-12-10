'use client'

import Image from 'next/image'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Ellipsis, EllipsisVertical, Share, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import type { PwaInstallState } from '@/lib/pwa/usePwaInstall'
import styles from './PwaInstallPromotion.module.css'

type InstallState = PwaInstallState

function useHomePromotionVisibility(eligible: boolean, canStart: boolean) {
  const [visible, setVisible] = useState(false)
  const presented = useRef(false)
  const interrupted = useRef(false)

  useEffect(() => {
    if (!eligible) return

    let timer: number | undefined
    const cancelTimer = () => {
      window.clearTimeout(timer)
      timer = undefined
    }
    const sync = () => {
      const otherDialog = document.querySelector('[role="dialog"][aria-modal="true"]:not([data-pwa-install-dialog])')
      const profileOpen = document.querySelector('[data-profile-menu-open="true"]')
      const homeReady = document.querySelector('[data-home-entrance-complete="true"]')
      if (document.hidden || otherDialog || profileOpen || !homeReady) {
        cancelTimer()
        if (presented.current) {
          interrupted.current = true
          setVisible(false)
        }
        return
      }
      if (timer !== undefined || presented.current || interrupted.current) return
      if (!canStart) return
      timer = window.setTimeout(() => {
        timer = undefined
        presented.current = true
        setVisible(true)
      }, 1000)
    }
    const observer = new MutationObserver(sync)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-home-entrance-complete', 'data-profile-menu-open', 'aria-modal'],
    })
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      cancelTimer()
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [eligible, canStart])

  return visible && eligible
}

function getInstallSteps(platform: InstallState['platform']) {
  if (platform === 'ios' || platform === 'ios-safari') {
    return [
      ...(platform === 'ios-safari' ? [
        <span key="menu">하단의 <strong className="font-bold">메뉴 버튼</strong><Ellipsis size={15} aria-hidden className="mx-1 inline-block align-[-2px] text-highlight" />을 눌러 주세요.</span>,
      ] : []),
      <span key="share">{platform === 'ios' ? '상단의 ' : ''}<strong className="font-bold">공유 버튼</strong><Share size={15} aria-hidden className="mx-1 inline-block align-[-2px] text-highlight" />을 눌러 주세요.</span>,
      <span key="more"><strong className="font-bold">더보기</strong>를 선택해 주세요.</span>,
      '홈 화면에 추가를 선택해 주세요.',
    ]
  }
  if (platform === 'mac-safari') {
    return [
      '상단 메뉴바 파일 → Dock에 추가 클릭',
      <span key="share">또는 주소창 옆 <strong className="font-bold">공유 버튼</strong><Share size={15} aria-hidden className="mx-1 inline-block align-[-2px] text-highlight" /> → Dock에 추가</span>,
    ]
  }
  if (platform === 'android') {
    return [
      <span key="menu">브라우저 <strong className="font-bold">메뉴 버튼</strong><EllipsisVertical size={15} aria-hidden className="mx-1 inline-block align-[-2px] text-highlight" />을 눌러 주세요.</span>,
      '설치 및 바로가기 만들기를 선택해 주세요.',
      '설치를 확인해 주세요.',
    ]
  }
  if (platform === 'unsupported') return ['Chrome 또는 Safari에서 부캐에 접속해 주세요.', '브라우저의 앱 설치 또는 홈 화면에 추가 메뉴를 이용해 주세요.']
  return ['주소 표시줄의 설치 아이콘을 눌러 주세요.', '아이콘이 없으면 브라우저 메뉴에서 앱 설치 항목을 찾아 주세요.', '설치창에서 설치를 눌러 주세요.']
}

function InstallCard({ install, mobile, initialGuide = false, initialError = false }: {
  install: InstallState
  mobile: boolean
  initialGuide?: boolean
  initialError?: boolean
}) {
  const [closing, setClosing] = useState(false)
  const reducedMotion = useReducedMotion()
  const [showGuide, setShowGuide] = useState(initialGuide)
  const [error, setError] = useState(initialError)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const dismiss = install.dismiss
  const safariGuide = showGuide && install.platform === 'mac-safari'
  const guideDialog = initialGuide || safariGuide
  const modal = mobile || guideDialog
  const guideTitle = safariGuide
    ? 'Dock에 추가하기'
    : (install.platform === 'ios' || install.platform === 'ios-safari')
      ? '홈 화면에 추가하기'
      : '앱 설치 안내'

  useEffect(() => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }, [])

  const onClose = useCallback(() => setClosing(true), [])
  const dialogRef = useDialogFocus({
    open: modal,
    onClose,
    returnFocusRef,
    initialFocusRef: closeButtonRef,
  })

  useEffect(() => {
    if (modal) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [modal, onClose])

  const onInstall = async () => {
    if (showGuide) {
      onClose()
      return
    }
    // Keep the native prompt call inside the user's click gesture.
    const outcome = await install.requestInstall()
    if (outcome === 'accepted' || outcome === 'dismissed') {
      onClose()
    } else {
      setError(outcome === 'failed')
      setShowGuide(true)
    }
  }

  const content = (
    <motion.div
      initial={{ y: reducedMotion ? 0 : mobile ? '100%' : -6, opacity: 1 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: reducedMotion ? 0 : mobile ? 'calc(100% + 48px)' : -6, opacity: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' }}
      ref={modal ? dialogRef : undefined}
      role={modal ? 'dialog' : 'region'}
      aria-modal={modal ? true : undefined}
      data-pwa-install-dialog={modal ? '' : undefined}
      aria-labelledby="pwa-install-title"
      aria-describedby="pwa-install-description"
      data-pwa-install-sheet={mobile ? '' : undefined}
      style={{ backgroundColor: '#29292d', ...(guideDialog && !mobile ? { width: 440, maxWidth: '100%' } : {}) }}
      className={mobile
        ? `${styles.sheet} relative max-h-[85dvh] w-full overflow-y-auto rounded-3xl border border-white/10 px-6 pt-3 pb-6 shadow-xl`
        : `${styles.card} relative max-h-[calc(100dvh-128px)] overflow-y-auto rounded-2xl border border-white/10 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.32)]`}
    >
      {mobile ? <div aria-hidden className="mx-auto mb-5 h-1 w-9 rounded-full bg-white/25" /> : null}
      <button
        ref={closeButtonRef}
        type="button"
        aria-label="설치 안내 닫기"
        onClick={onClose}
        className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-highlight"
      >
        <X size={18} aria-hidden />
      </button>
      {!guideDialog ? <Image src="/icons/icon-192.png?v=2" alt="" width={40} height={40} className="mb-3 rounded-xl" unoptimized /> : null}
      <h2 id="pwa-install-title" className="text-[16px] leading-6 font-semibold tracking-tight text-white">{guideDialog ? guideTitle : 'Bukae(부캐)를 앱으로 사용하기'}</h2>
      <p id="pwa-install-description" className="mt-1 text-[13px] leading-5 tracking-tight text-white/75">{safariGuide ? 'macOS Sonoma 14 이상에서 Safari로 추가할 수 있어요.' : guideDialog ? '아래 방법으로 부캐를 앱으로 설치해 보세요.' : '앱으로 설치해서 브라우저없이 이용해보세요.'}</p>
      {showGuide ? (
        <div className="mt-4 rounded-xl bg-black/15 p-3">
          {error ? <p role="alert" className="mb-3 text-[13px] leading-5 text-white/80">설치 창을 열지 못했어요. 아래 방법으로 설치해 주세요.</p> : null}
          <ol aria-label="앱 설치 방법" className="space-y-2 text-[13px] leading-5 text-white/85">
            {getInstallSteps(install.platform).map((step, index) => (
              <li key={`${install.platform}-${index}`} className="flex gap-2"><span className="text-highlight">{index + 1}.</span><span>{step}</span></li>
            ))}
          </ol>
        </div>
      ) : null}
      <div className={`${styles.actions} mt-5 flex items-center justify-end gap-2 ${mobile ? '[&>button]:min-h-11' : ''}`}>
        {!guideDialog ? <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-[14px] text-white/55 hover:text-white focus-visible:outline-2 focus-visible:outline-highlight">나중에</button> : null}
        <button type="button" onClick={() => { void onInstall() }} disabled={install.isPrompting} className={`${guideDialog ? 'w-full' : ''} rounded-lg bg-highlight px-4 py-2 text-[14px] font-semibold text-brand hover:bg-white disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight`}>{showGuide ? '확인' : install.isPrompting ? '설치 중…' : '지금 설치'}</button>
      </div>
    </motion.div>
  )

  const presentation = !modal ? (
    <div style={{ position: 'absolute', top: '100%', right: 0, zIndex: 40, width: 320, maxWidth: 'calc(100vw - 40px)', marginTop: 12 }}>
      {content}
    </div>
  ) : (
    <ModalPortal>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)' }} className={`fixed inset-0 z-[100] flex ${mobile ? 'items-end px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]' : 'items-center justify-center p-5'}`} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
        {content}
      </motion.div>
    </ModalPortal>
  )

  return <AnimatePresence onExitComplete={dismiss}>{closing ? null : presentation}</AnimatePresence>
}

function HomePromotion({ install }: { install: InstallState }) {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)')
    const update = () => setMobile(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const eligible = install.isReady && !install.isInstalled && !install.isSuppressed && install.platform !== 'unsupported'
  const canStart = install.platform !== 'chromium' || install.canPrompt
  const visible = useHomePromotionVisibility(eligible, canStart)
  return visible ? <InstallCard key={mobile ? 'mobile' : 'desktop'} install={install} mobile={mobile} /> : null
}

export function PwaInstallPromotion({ active, install }: { active: boolean; install: InstallState }) {
  return active ? <HomePromotion install={install} /> : null
}

export function PwaInstallGuide({ install, onClose, error = false }: {
  install: InstallState
  onClose: () => void
  error?: boolean
}) {
  return <InstallCard install={{ ...install, dismiss: onClose }} mobile={false} initialGuide initialError={error} />
}
