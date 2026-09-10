'use client'

import { CircleHelp } from 'lucide-react'

export function CommonAnalysisCreditHelp() {
  return (
    <div className="group relative mt-[2px]">
      <button
        type="button"
        aria-label="기획 인사이트 크레딧 안내"
        className="inline-flex size-5 items-center justify-center rounded-full text-white/45 transition-colors hover:text-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
      >
        <CircleHelp aria-hidden size={17} strokeWidth={1.8} />
      </button>
      <div role="tooltip" className="pointer-events-none absolute right-0 top-full z-10 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <p className="flex items-center justify-between gap-4 font-12-rg text-white/70">
          <span>기획 인사이트</span>
          <span className="text-highlight">200 크레딧</span>
        </p>
      </div>
    </div>
  )
}
