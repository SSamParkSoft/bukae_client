'use client'

import { useMemo, useState } from 'react'
import type { ScriptTrackKind, ScriptTrackSegment, ScriptTracks } from '@/lib/types/domain'
import { ScriptTrackUnavailableView } from './ScriptTrackStates'

export function formatScriptTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remainingSeconds = total % 60

  return hours > 0
    ? `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
    : `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
}

function getSegments(data: ScriptTracks, kind: ScriptTrackKind): ScriptTrackSegment[] {
  return kind === 'narration' ? data.narrationSegments : data.screenTextEvents
}

function getDefaultKind(data: ScriptTracks): ScriptTrackKind | null {
  const hasNarration = data.narrationSegments.length > 0
  const hasScreenText = data.screenTextEvents.length > 0

  if (data.transcriptMode === 'subtitle_dominant' && hasScreenText) return 'screenText'
  if (data.transcriptMode === 'mixed_narration_subtitle' && hasNarration) return 'narration'
  if (hasNarration) return 'narration'
  if (hasScreenText) return 'screenText'
  return null
}

function sortSegments(segments: ScriptTrackSegment[]): ScriptTrackSegment[] {
  return [...segments].sort((left, right) => (
    left.startTimeSec - right.startTimeSec || left.id.localeCompare(right.id)
  ))
}

function TrackSegmentRow({ segment }: { segment: ScriptTrackSegment }) {
  return (
    <div className="flex gap-4 border-b border-white/10 px-6 py-4 last:border-b-0">
      <time
        dateTime={segment.startTimeSec.toString()}
        className="w-16 shrink-0 pt-0.5 font-13-md tabular-nums text-white/45"
      >
        {formatScriptTimestamp(segment.startTimeSec)}
      </time>
      <p className="min-w-0 whitespace-pre-wrap font-16-rg leading-7 text-white/84">
        {segment.text}
      </p>
    </div>
  )
}

function FixedOverlayList({ data }: { data: ScriptTracks }) {
  if (data.fixedOverlays.length === 0) return null

  return (
    <section className="border-b border-white/10 px-6 py-4">
      <h3 className="font-13-md text-white/45">고정 자막</h3>
      <div className="mt-2 flex min-w-0 flex-wrap gap-1.5">
        {data.fixedOverlays.map((overlay) => (
          <span
            key={overlay.id}
            className="max-w-full truncate rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-13-rg text-white/70"
            title={overlay.text}
          >
            {overlay.text}
          </span>
        ))}
      </div>
    </section>
  )
}

export function ScriptTrackTab({ data }: { data: ScriptTracks | null }) {
  const availableKinds = useMemo<ScriptTrackKind[]>(() => {
    if (!data) return []
    return [
      ...(data.narrationSegments.length > 0 ? ['narration' as const] : []),
      ...(data.screenTextEvents.length > 0 ? ['screenText' as const] : []),
    ]
  }, [data])
  const [activeKind, setActiveKind] = useState<ScriptTrackKind | null>(() => (
    data ? getDefaultKind(data) : null
  ))

  if (!data) return <ScriptTrackUnavailableView />

  const resolvedActiveKind = activeKind && availableKinds.includes(activeKind)
    ? activeKind
    : getDefaultKind(data)
  const visibleSegments = resolvedActiveKind
    ? sortSegments(getSegments(data, resolvedActiveKind))
    : []

  return (
    <div className="flex flex-col">
      {availableKinds.length > 0 ? (
        <div role="tablist" aria-label="스크립트 트랙" className="flex gap-2 border-b border-white/10 px-6 py-4">
          {availableKinds.map((kind) => {
            const isActive = kind === resolvedActiveKind
            const label = kind === 'narration' ? '전체 음성 스크립트' : '화면 자막'
            return (
              <button
                key={kind}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveKind(kind)}
                className={`rounded-full px-3 py-1.5 font-13-md transition-colors ${
                  isActive ? 'bg-highlight/20 text-highlight' : 'text-white/50 hover:text-white/80'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      ) : null}

      <FixedOverlayList data={data} />

      {visibleSegments.length > 0 ? (
        <div>
          {visibleSegments.map((segment) => <TrackSegmentRow key={segment.id} segment={segment} />)}
        </div>
      ) : (
        <p className="px-6 py-12 text-center font-14-rg text-white/45">
          표시할 스크립트가 없습니다.
        </p>
      )}
    </div>
  )
}
