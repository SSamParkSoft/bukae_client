'use client'

import { useState } from 'react'
import type { ReferenceAnalysisView } from '../lib/referenceViewTypes'
import { AudioLines, Camera, Captions, ChevronDown, ClipboardList, Frame, Gauge, Heart, Layers3, Music, Palette, ScrollText, Scissors, type LucideIcon } from 'lucide-react'
import { ReferenceEmbed, ReferenceTimecode } from './ReferenceEmbed'

const STYLE_LABELS: Record<string, string> = {
  camera: '카메라',
  composition: '구도',
  editing: '편집',
  caption: '자막',
  bgm: '배경음악',
  soundEffects: '효과음',
  emotion: '감정',
}

const OVERALL_STYLE_LABELS: Record<string, string> = {
  summary: '전체 요약',
  visualTone: '시각적 톤',
  editingRhythm: '편집 리듬',
  captionStrategy: '자막 전략',
  soundStrategy: '사운드 전략',
  emotionalArc: '감정 곡선',
}

const STYLE_ICONS: Record<string, LucideIcon> = {
  camera: Camera,
  composition: Frame,
  editing: Scissors,
  caption: Captions,
  bgm: Music,
  soundEffects: AudioLines,
  emotion: Heart,
}

const OVERALL_STYLE_ICONS: Record<string, LucideIcon> = {
  summary: ClipboardList,
  visualTone: Palette,
  editingRhythm: Gauge,
  captionStrategy: Captions,
  soundStrategy: Music,
  emotionalArc: Heart,
}

export function ReferenceIndividualView({ analysis, showEmbed = true, onSeek }: { analysis: ReferenceAnalysisView; showEmbed?: boolean; onSeek?: (seconds: number) => void }) {
  const result = analysis.result
  const [isFrameworkOpen, setIsFrameworkOpen] = useState(false)
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false)
  const [isOverallStyleOpen, setIsOverallStyleOpen] = useState(false)
  if (analysis.timestampValidationError) return <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">분석 결과의 타임스탬프를 검증하지 못했습니다.</p>
  if (!result) return null

  return (
    <div className="space-y-8">
      {showEmbed ? <ReferenceEmbed platform={analysis.platform} platformVideoId={analysis.platformVideoId} /> : null}
      <section aria-labelledby="reference-summary-title" className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <h2 id="reference-summary-title" className="flex items-center gap-2 font-18-bd text-white"><ClipboardList aria-hidden size={20} className="text-highlight" />핵심 요약</h2>
        <p className="mt-4 font-14-rg leading-relaxed text-white/80">{result.videoSummary.content}</p>
        <p className="mt-3 font-14-rg leading-relaxed text-white/65">{result.videoSummary.flow}</p>
        <ol className="mt-4 space-y-2 font-14-rg leading-relaxed text-white/80">
          {result.videoSummary.threeLineSummary.map((line, index) => <li key={`${index}-${line}`}><span className="mr-2 text-highlight">{index + 1}.</span>{line}</li>)}
        </ol>
      </section>
      <section aria-labelledby="reference-framework-title" className="space-y-4 border-b border-white/20 py-3">
        <button type="button" aria-expanded={isFrameworkOpen} aria-controls="reference-framework-content" onClick={() => setIsFrameworkOpen((open) => !open)} className="flex w-full items-center justify-between text-left font-20-bd text-white">
          <span id="reference-framework-title" className="flex items-center gap-2"><Layers3 aria-hidden size={20} className="text-highlight" />영상 프레임워크</span>
          <ChevronDown aria-hidden size={20} className={`transition-transform ${isFrameworkOpen ? 'rotate-180' : ''}`} />
        </button>
        {isFrameworkOpen ? <div id="reference-framework-content" className="space-y-4">{result.frameworkStages.map((stage) => {
          const linkedTranscriptSegments = result.transcriptSegments.filter((segment) => stage.transcriptSegmentIds.includes(segment.id))
          return (
          <article key={stage.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-16-bd text-white">{stage.name}</h3>
              </div>
              <ReferenceTimecode
                startTimeSec={stage.startSec}
                endTimeSec={stage.endSec}
                platform={analysis.platform}
                platformVideoId={analysis.platformVideoId}
                onSeek={onSeek}
              />
            </div>
            <p className="mt-3 max-w-xl font-14-rg leading-relaxed text-white/75">{stage.contentSummary}</p>
            {linkedTranscriptSegments.length > 0 && (
              <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-black/10 p-3">
                <p className="font-13-md text-[#e8fff7]">사용된 스크립트</p>
                {linkedTranscriptSegments.map((segment) => (
                  <div key={segment.id} className="border-l-2 border-highlight/50 pl-3">
                    <ReferenceTimecode startTimeSec={segment.startSec} endTimeSec={segment.endSec} platform={analysis.platform} platformVideoId={analysis.platformVideoId} onSeek={onSeek} tooltipDirection="right" />
                    <p className="mt-1 font-14-rg leading-relaxed text-white/70">{segment.text}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
              {Object.entries(stage.style).map(([key, observations]) => {
                const Icon = STYLE_ICONS[key]
                return (
                  <div key={key}>
                    <h4 className="flex items-center gap-1.5 font-13-md">{Icon ? <Icon aria-hidden size={15} strokeWidth={1.8} className="text-highlight" /> : null}<span className="text-[#e8fff7]">{STYLE_LABELS[key] ?? key}</span></h4>
                    <ul className="mt-1 space-y-1 font-14-rg text-white/65">
                      {observations.length > 0 ? observations.map((observation) => (
                        <li key={`${key}-${observation.startSec}-${observation.endSec}-${observation.sceneIds.join('-')}`}>
                          <ReferenceTimecode
                            startTimeSec={observation.startSec}
                            endTimeSec={observation.endSec}
                            platform={analysis.platform}
                            platformVideoId={analysis.platformVideoId}
                            onSeek={onSeek}
                            tooltipDirection="right"
                          />
                          <div className="mt-2 space-y-2">
                            <p className="font-14-md text-white">{observation.choice}</p>
                            <div className="flex flex-wrap gap-1.5">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="rounded-sm border border-white/10 bg-white/10 px-1 py-0.5 font-12-md text-white/85">효과</span>
                                <span className="font-12-rg text-white/70">{observation.effect}</span>
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="rounded-sm border border-white/10 bg-white/10 px-1 py-0.5 font-12-md text-white/85">패턴</span>
                                <span className="font-12-rg text-white/70">{observation.pattern}</span>
                              </span>
                            </div>
                          </div>
                        </li>
                      )) : <li>기록 없음</li>}
                    </ul>
                  </div>
                )
              })}
            </div>
          </article>
          )
        })}</div> : null}
      </section>
      <section aria-labelledby="reference-transcript-title" className="space-y-3 border-b border-white/20 py-3">
        <button type="button" aria-expanded={isTranscriptOpen} aria-controls="reference-transcript-content" onClick={() => setIsTranscriptOpen((open) => !open)} className="flex w-full items-center justify-between text-left font-20-bd text-white">
          <span id="reference-transcript-title" className="flex items-center gap-2"><ScrollText aria-hidden size={20} className="text-highlight" />전체 스크립트</span>
          <ChevronDown aria-hidden size={20} className={`transition-transform ${isTranscriptOpen ? 'rotate-180' : ''}`} />
        </button>
        {isTranscriptOpen ? <div id="reference-transcript-content" className="space-y-3">{result.transcriptSegments.map((segment) => (
          <article key={segment.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <ReferenceTimecode
              startTimeSec={segment.startSec}
              endTimeSec={segment.endSec}
              platform={analysis.platform}
              platformVideoId={analysis.platformVideoId}
              onSeek={onSeek}
              tooltipDirection="right"
            />
            <p className="mt-2 font-14-rg leading-relaxed text-white/80">{segment.text}</p>
          </article>
        ))}</div> : null}
      </section>
      <section aria-labelledby="reference-style-title" className="space-y-4 py-3">
        <button type="button" aria-expanded={isOverallStyleOpen} aria-controls="reference-style-content" onClick={() => setIsOverallStyleOpen((open) => !open)} className="flex w-full items-center justify-between text-left font-20-bd text-white">
          <span id="reference-style-title" className="flex items-center gap-2"><Palette aria-hidden size={20} className="text-highlight" />전체 스타일</span>
          <ChevronDown aria-hidden size={20} className={`transition-transform ${isOverallStyleOpen ? 'rotate-180' : ''}`} />
        </button>
        {isOverallStyleOpen ? <div id="reference-style-content" className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:grid-cols-2">
          {Object.entries(result.overallStyle).map(([key, value]) => {
            const Icon = OVERALL_STYLE_ICONS[key]
            return <div key={key}><h3 className="flex items-center gap-1.5 font-13-md">{Icon ? <Icon aria-hidden size={15} strokeWidth={1.8} className="text-highlight" /> : null}<span className="text-[#e8fff7]">{OVERALL_STYLE_LABELS[key] ?? key}</span></h3><p className="mt-1 font-14-rg text-white/70">{value || '기록 없음'}</p></div>
          })}
        </div> : null}
      </section>
    </div>
  )
}
