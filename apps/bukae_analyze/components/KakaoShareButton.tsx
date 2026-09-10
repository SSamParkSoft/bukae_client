'use client'

import type { ReactNode } from 'react'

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

export function KakaoShareButton({ onClick, disabled, children }: {
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] px-5 font-14-sm text-black/85 shadow-[0_14px_34px_rgba(254,229,0,0.2)] transition-all hover:scale-[1.02] hover:bg-[#FEE500]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FEE500] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
    >
      <KakaoTalkSymbol />
      {children}
    </button>
  )
}
