'use client'

import { useState, type FocusEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const OPEN_CHAT_URL = 'https://open.kakao.com/o/pnG84lsi'

function KakaoTalkSymbol() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <path
        fill="black"
        d="M9 2.25c-4.14 0-7.5 2.64-7.5 5.9 0 2.1 1.42 3.95 3.55 5L4.38 15.6c-.08.3.26.55.52.38l2.92-1.94c.38.04.78.06 1.18.06 4.14 0 7.5-2.64 7.5-5.95 0-3.26-3.36-5.9-7.5-5.9Z"
      />
    </svg>
  )
}

export function OpenChatButton() {
  const [isOpen, setIsOpen] = useState(false)

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextFocusedElement = event.relatedTarget

    if (nextFocusedElement instanceof Node && event.currentTarget.contains(nextFocusedElement)) {
      return
    }

    setIsOpen(false)
  }

  return (
    <div
      className="relative"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={handleBlur}
    >
      <button
        type="button"
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FEE500] px-4 font-14-sm text-black/85 transition-all hover:scale-[1.02] hover:bg-[#FEE500]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FEE500]"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <KakaoTalkSymbol />
        <span>카카오 오픈채팅</span>
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute left-0 top-[calc(100%+10px)] z-50 w-[280px] rounded-xl border border-white/10 bg-brand/95 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-glass-soft"
          >
            <p className="font-16-md text-white">오픈채팅에서 업데이트를 받아보세요.</p>
            <p className="mt-2 font-14-rg text-white/65">
              새 기능, 개선 사항, 사용 안내를 가장 빠르게 확인하실 수 있습니다.
            </p>
            <a
              href={OPEN_CHAT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] px-4 font-14-sm text-black/85 transition-all hover:scale-[1.02] hover:bg-[#FEE500]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FEE500]"
            >
              <KakaoTalkSymbol />
              참여하기
            </a>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
