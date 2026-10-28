'use client'

import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { formatReferenceTime } from '../lib/referenceReport'
import type { ReferenceAnalysisView } from '../lib/referenceViewTypes'
import { Camera, Captions, ChevronDown, Clapperboard, ClipboardList, Layers3, ScanEye, ScrollText, Volume2 } from 'lucide-react'
import { ReferenceEmbed, ReferenceTimecode } from './ReferenceEmbed'
import { ReferenceSourceMetadata } from './ReferenceSourceMetadata'

export function ReferenceIndividualView({ analysis, showEmbed = true, onSeek }: { analysis: ReferenceAnalysisView; showEmbed?: boolean; onSeek?: (seconds: number) => void }) {
  const result = analysis.result
  const [isFrameworkOpen, setIsFrameworkOpen] = useState(false)
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false)
  const [openDisclosures, setOpenDisclosures] = useState<Record<string, boolean>>({})
  const shouldReduceMotion = useReducedMotion() === true
  if (analysis.timestampValidationError) return <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">분석 결과의 타임스탬프를 검증하지 못했습니다.</p>
  if (!result) return null
  const scenesById = new Map(result.scenes.map((scene) => [scene.id, scene]))

  return (
    <div className="space-y-8">
      {showEmbed ? <ReferenceEmbed platform={analysis.platform} platformVideoId={analysis.platformVideoId} /> : null}
      <ReferenceSourceMetadata platform={analysis.platform} platformVideoId={analysis.platformVideoId} durationSec={analysis.durationSec} sourceMetadata={analysis.sourceMetadata} />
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
        <AnimatePresence initial={false}>
          {isFrameworkOpen ? <motion.div id="reference-framework-content" initial={shouldReduceMotion ? false : { height: 0, opacity: 0, y: -4 }} animate={{ height: 'auto', opacity: 1, y: 0 }} exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0, y: -4 }} transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }} className="space-y-4 overflow-hidden">{result.frameworkStages.map((stage) => {
          const linkedTranscriptSegments = result.transcriptSegments.filter((segment) => stage.transcriptSegmentIds.includes(segment.id))
          const linkedScenes = stage.sceneIds.flatMap((sceneId) => {
            const scene = scenesById.get(sceneId)
            return scene ? [scene] : []
          })
          const directingDisclosureId = `reference-directing-interpretation-${stage.id}`
          const sceneDisclosureId = `reference-scene-interpretation-${stage.id}`
          const isDirectingOpen = openDisclosures[directingDisclosureId] ?? false
          const isSceneOpen = openDisclosures[sceneDisclosureId] ?? false
          return (
          <article key={stage.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="font-16-bd text-white">{stage.name}</h3>
              <span className="font-14-rg text-white/55">{stage.role}</span>
            </div>
            <p className="mt-3 font-14-rg leading-relaxed text-white/75">{stage.contentSummary}</p>
            {linkedTranscriptSegments.length > 0 && (
              <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-black/10 p-3">
                <p className="font-13-md text-[#e8fff7]">사용된 스크립트</p>
                {linkedTranscriptSegments.map((segment) => (
                  <div key={segment.id} className="border-l-2 border-highlight/50 pl-3">
                    <p className="font-14-rg leading-relaxed text-white/70">{segment.text}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
              <button type="button" aria-expanded={isDirectingOpen} aria-controls={directingDisclosureId} onClick={() => setOpenDisclosures((current) => ({ ...current, [directingDisclosureId]: !isDirectingOpen }))} className="flex w-full items-center justify-between text-left font-13-md text-[#e8fff7]">
                <span>연출 해석</span>
                <ChevronDown aria-hidden size={16} className={isDirectingOpen ? 'rotate-180 text-highlight transition-transform' : 'text-highlight transition-transform'} />
              </button>
              <AnimatePresence initial={false}>
                {isDirectingOpen ? (
                  <motion.div id={directingDisclosureId} initial={shouldReduceMotion ? false : { height: 0, opacity: 0, y: -4 }} animate={{ height: 'auto', opacity: 1, y: 0 }} exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0, y: -4 }} transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }} className="overflow-hidden">
                    <p className="mt-3 max-w-none whitespace-pre-wrap font-14-rg leading-relaxed text-white">{stage.integratedInterpretation}</p>
                    <div className="mt-3 flex flex-col gap-2">
                      {stage.videoEvidence.map((evidence, index) => (
                        <article key={`${evidence.referenceAnalysisId}-${evidence.frameworkStageId}-${evidence.startSec}-${evidence.endSec}`} className="rounded-xl p-3">
                          <p className="font-12-md text-[#e8fff7]">근거 {index + 1} <span className="text-white/65">[{formatReferenceTime(evidence.startSec)} ~ {formatReferenceTime(evidence.endSec)}]</span></p>
                          <p className="mt-2 font-14-rg leading-relaxed text-white/80">{evidence.observation}</p>
                        </article>
                      ))}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
            {linkedScenes.length > 0 && (
              <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                <button type="button" aria-expanded={isSceneOpen} aria-controls={sceneDisclosureId} onClick={() => setOpenDisclosures((current) => ({ ...current, [sceneDisclosureId]: !isSceneOpen }))} className="flex w-full items-center justify-between text-left font-13-md text-[#e8fff7]">
                  <span>사용된 장면 해석</span>
                  <ChevronDown aria-hidden size={16} className={isSceneOpen ? 'rotate-180 text-highlight transition-transform' : 'text-highlight transition-transform'} />
                </button>
                <AnimatePresence initial={false}>
                  {isSceneOpen ? (
                    <motion.div id={sceneDisclosureId} initial={shouldReduceMotion ? false : { height: 0, opacity: 0, y: -4 }} animate={{ height: 'auto', opacity: 1, y: 0 }} exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0, y: -4 }} transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }} className="overflow-hidden">
                      <ul className="mt-3 space-y-3">
                        {linkedScenes.map((scene) => (
                          <li key={scene.id} className="space-y-2 rounded-xl border border-white/10 bg-black/10 p-3">
                            <div className="divide-y divide-white/10">
                              <div className="grid grid-cols-[18px_64px_minmax(0,1fr)] gap-2 py-2">
                                <ScanEye aria-hidden size={15} className="mt-0.5 text-highlight/75" />
                                <span className="font-14-md text-white/45">장면 내용</span>
                                <p className="font-14-rg leading-relaxed text-white/80">{scene.subject} · {scene.action} · {scene.visibleContent}</p>
                              </div>
                              <div className="grid grid-cols-[18px_64px_minmax(0,1fr)] gap-2 py-2">
                                <Camera aria-hidden size={15} className="mt-0.5 text-highlight/75" />
                                <span className="font-14-md text-white/45">촬영 방식</span>
                                <p className="font-14-rg leading-relaxed text-white/75">{scene.camera} · {scene.framing} · {scene.composition}</p>
                              </div>
                              {scene.captionSignals.length > 0 && (
                                <div className="grid grid-cols-[18px_64px_minmax(0,1fr)] gap-2 py-2">
                                  <Captions aria-hidden size={15} className="mt-0.5 text-highlight/75" />
                                  <span className="font-14-md text-white/45">자막</span>
                                  <p className="font-14-rg leading-relaxed text-white/75">{scene.captionSignals.join(' · ')}</p>
                                </div>
                              )}
                              {scene.audioSignals.length > 0 && (
                                <div className="grid grid-cols-[18px_64px_minmax(0,1fr)] gap-2 py-2">
                                  <Volume2 aria-hidden size={15} className="mt-0.5 text-highlight/75" />
                                  <span className="font-14-md text-white/45">오디오</span>
                                  <p className="font-14-rg leading-relaxed text-white/75">{scene.audioSignals.join(' · ')}</p>
                                </div>
                              )}
                              <div className="grid grid-cols-[18px_64px_minmax(0,1fr)] gap-2 py-2">
                                <Clapperboard aria-hidden size={15} className="mt-0.5 text-highlight/75" />
                                <span className="font-14-md text-white/45">서사 역할</span>
                                <p className="font-14-rg leading-relaxed text-white/75">{scene.narrativeFunction}</p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            )}
          </article>
          )
          })}</motion.div> : null}
        </AnimatePresence>
      </section>
      <section aria-labelledby="reference-transcript-title" className="space-y-3 border-b border-white/20 py-3">
        <button type="button" aria-expanded={isTranscriptOpen} aria-controls="reference-transcript-content" onClick={() => setIsTranscriptOpen((open) => !open)} className="flex w-full items-center justify-between text-left font-20-bd text-white">
          <span id="reference-transcript-title" className="flex items-center gap-2"><ScrollText aria-hidden size={20} className="text-highlight" />전체 스크립트</span>
          <ChevronDown aria-hidden size={20} className={`transition-transform ${isTranscriptOpen ? 'rotate-180' : ''}`} />
        </button>
        <AnimatePresence initial={false}>
          {isTranscriptOpen ? <motion.div id="reference-transcript-content" initial={shouldReduceMotion ? false : { height: 0, opacity: 0, y: -4 }} animate={{ height: 'auto', opacity: 1, y: 0 }} exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0, y: -4 }} transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }} className="space-y-3 overflow-hidden">{result.transcriptSegments.map((segment) => (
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
          ))}</motion.div> : null}
        </AnimatePresence>
      </section>
    </div>
  )
}
