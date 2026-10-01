'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ShootingSceneReferenceCaptureViewModel, ShootingSceneViewModel } from '@/features/shootingGuide/types/viewModel'
import { SceneContentItem } from './SceneContentItem'

function SceneCardHeader({
  sceneLabel,
  durationLabel,
}: {
  sceneLabel: string
  durationLabel: string
}) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-white/20">
      <span className="font-medium text-white bg-white/10 rounded-lg px-6 py-4" style={{ fontSize: 'clamp(14px, 0.9vw, 16px)' }}>
        {sceneLabel}&nbsp;&nbsp;({durationLabel})
      </span>
    </div>
  )
}

interface SceneCardProps {
  scene: ShootingSceneViewModel
}

function ReferenceCaptureCarousel({
  captures,
  sceneLabel,
}: {
  captures: ShootingSceneReferenceCaptureViewModel[]
  sceneLabel: string
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [failedCaptureUrls, setFailedCaptureUrls] = useState<Set<string>>(() => new Set())
  const activeCapture = captures[activeIndex]
  const hasMultipleCaptures = captures.length > 1
  const captureContentKey = JSON.stringify(captures.map((capture) => capture.imageUrl))

  useEffect(() => {
    setActiveIndex(0)
    setFailedCaptureUrls(new Set())
  }, [captureContentKey])

  if (!activeCapture) return null

  const activeCaptureFailed = failedCaptureUrls.has(activeCapture.imageUrl)

  const handleImageError = () => {
    setFailedCaptureUrls((current) => {
      if (current.has(activeCapture.imageUrl)) return current

      const next = new Set(current)
      next.add(activeCapture.imageUrl)
      return next
    })
  }

  const goToPrevious = () => {
    setActiveIndex((current) => (current === 0 ? captures.length - 1 : current - 1))
  }

  const goToNext = () => {
    setActiveIndex((current) => (current + 1) % captures.length)
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="tracking-[-0.04em] text-white/60" style={{ fontSize: 'clamp(16px, 1.04vw, 20px)' }}>
          레퍼런스 캡쳐
        </p>
        <span className="rounded-full border border-highlight/20 bg-highlight/10 px-2.5 py-1 text-xs font-medium text-highlight">
          {activeCapture.label || `${activeIndex + 1}/${captures.length}`}
        </span>
      </div>
      <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-black/30 shadow-[0_18px_40px_rgba(0,0,0,0.24)]">
        {activeCaptureFailed ? (
          <div
            role="img"
            aria-label="레퍼런스 이미지를 불러오지 못했습니다"
            className="flex aspect-[9/16] max-h-[420px] w-full items-center justify-center bg-white/[0.03] px-6 text-center text-sm text-white/60"
          >
            레퍼런스 이미지를 불러오지 못했습니다
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeCapture.imageUrl}
            alt={`${sceneLabel} 레퍼런스 캡쳐 ${activeIndex + 1}`}
            onError={handleImageError}
            className="aspect-[9/16] max-h-[420px] w-full object-cover"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.18)_0%,rgba(0,0,0,0)_34%,rgba(0,0,0,0.36)_100%)]" />
        {hasMultipleCaptures ? (
          <>
            <button
              type="button"
              onClick={goToPrevious}
              className="absolute left-3 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white/80 backdrop-blur-md transition hover:border-highlight/45 hover:bg-highlight/20 hover:text-highlight"
              aria-label="이전 레퍼런스 캡쳐"
            >
              <ChevronLeft className="size-4" strokeWidth={2} aria-hidden />
            </button>
            <button
              type="button"
              onClick={goToNext}
              className="absolute right-3 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white/80 backdrop-blur-md transition hover:border-highlight/45 hover:bg-highlight/20 hover:text-highlight"
              aria-label="다음 레퍼런스 캡쳐"
            >
              <ChevronRight className="size-4" strokeWidth={2} aria-hidden />
            </button>
          </>
        ) : null}
      </div>
      {hasMultipleCaptures ? (
        <div className="flex items-center justify-center gap-2" aria-label="레퍼런스 캡쳐 순서">
          {captures.map((capture, index) => (
            <button
              key={`${capture.imageUrl}-${index}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={[
                'h-2 rounded-full transition-all',
                index === activeIndex
                  ? 'w-6 bg-highlight shadow-[0_0_14px_rgba(160,255,246,0.45)]'
                  : 'w-2 bg-white/25 hover:bg-white/45',
              ].join(' ')}
              aria-label={`${index + 1}번째 레퍼런스 캡쳐 보기`}
              aria-current={index === activeIndex ? 'true' : undefined}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function SceneCard({ scene }: SceneCardProps) {
  const referenceCaptures = scene.referenceCaptures ?? []
  const hasReferenceCaptures = referenceCaptures.length > 0
  const scriptSection = (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="tracking-[-0.04em] text-white/60" style={{ fontSize: 'clamp(16px, 1.04vw, 20px)' }}>
          AI 추천 스크립트
        </p>
      </div>
      <div className="space-y-5">
        <SceneContentItem title="" items={scene.audioScriptItems} />
        <SceneContentItem title="" items={scene.fixedOverlayItems} />
      </div>
    </div>
  )

  return (
    <div className="border border-white/40 rounded-xl overflow-hidden mb-6">
      <SceneCardHeader
        sceneLabel={scene.sceneLabel}
        durationLabel={scene.durationLabel}
      />
      <div className="flex">
        <div className="w-3/5 p-6 space-y-10">
          <div className={hasReferenceCaptures ? 'grid grid-cols-[minmax(0,1fr)_minmax(180px,0.78fr)] gap-6' : ''}>
            <div className="min-w-0">
              <SceneContentItem
                title="AI 추천 촬영가이드"
                items={scene.visualGuideItems}
                columns={hasReferenceCaptures ? 1 : 2}
                fullWidthLabels={['필수 노출']}
              />
            </div>
            {hasReferenceCaptures ? (
              <ReferenceCaptureCarousel captures={referenceCaptures} sceneLabel={scene.sceneLabel} />
            ) : null}
          </div>
          <div className="h-px bg-white/20" />
          {scriptSection}
        </div>
        <div className="w-2/5 p-6 bg-white/20">
          <SceneContentItem title="AI 촬영감독 코멘트" items={scene.planningBasisItems} />
        </div>
      </div>
    </div>
  )
}
