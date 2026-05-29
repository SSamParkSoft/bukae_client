'use client'

import { useEffect, useState } from 'react'
import { FileStack, Sparkles } from 'lucide-react'
import type { CreationMode } from '@/lib/types/domain'

export function CreationModeSelection({
  selectedMode,
  onSelect,
}: {
  selectedMode: CreationMode | null
  onSelect: (mode: CreationMode) => void
}) {
  const [isHydrated, setIsHydrated] = useState(false)

  useEffect(() => {
    setIsHydrated(true)
  }, [])

  return (
    <section className="mx-6 mb-10">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="font-16-md text-highlight">제작 방식 선택</p>
          <h2 className="mt-1 font-28-md text-white">레퍼런스를 어떻게 활용할까요?</h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <button
          type="button"
          disabled={!isHydrated}
          onClick={() => onSelect('reference_template')}
          className={`group min-h-[220px] rounded-lg border p-6 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            selectedMode === 'reference_template'
              ? 'border-highlight bg-highlight/15'
              : 'border-white/15 bg-white/8 hover:border-white/35 hover:bg-white/12'
          }`}
        >
          <div className="mb-6 flex h-20 items-center justify-center rounded-lg bg-white/10">
            <FileStack className="size-10 text-white" strokeWidth={1.5} aria-hidden />
          </div>
          <h3 className="font-24-md text-white">레퍼런스 템플릿으로 만들기</h3>
          <p className="mt-3 font-16-rg leading-6 text-white/65">
            레퍼런스 영상의 자막 흐름과 씬 구성을 분석해, 바꿔야 할 부분만 입력하고 빠르게 새 촬영가이드와 자막을 만듭니다.
          </p>
        </button>

        <button
          type="button"
          disabled
          aria-disabled
          className="relative min-h-[220px] overflow-hidden rounded-lg border border-white/10 bg-white/5 p-6 text-left text-white/35"
        >
          <div className="mb-6 flex h-20 items-center justify-center rounded-lg bg-white/8">
            <Sparkles className="size-10" strokeWidth={1.5} aria-hidden />
          </div>
          <h3 className="font-24-md">레퍼런스 감성으로 만들기</h3>
          <p className="mt-3 font-16-rg leading-6">
            레퍼런스의 재미, 톤, 전개 방식을 추출해 내 브랜드에 맞는 새로운 기획으로 재구성합니다.
          </p>
          <div className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
            <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2 font-16-md text-white">
              Coming soon
            </span>
          </div>
        </button>
      </div>
    </section>
  )
}
