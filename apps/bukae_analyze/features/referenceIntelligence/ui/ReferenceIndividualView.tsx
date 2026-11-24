'use client'

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Camera, Captions, ChevronDown, Clapperboard, ClipboardList, Layers3, ScanEye, ScrollText, Volume2 } from 'lucide-react'
import { formatReferenceTime } from '../lib/referenceReport'
import type { ReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceEmbed, ReferenceTimecode } from './ReferenceEmbed'
import { ReferenceSourceMetadata } from './ReferenceSourceMetadata'

const sentenceSegmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('ko', { granularity: 'sentence' })
  : undefined

function withSentenceBreaks(text: string) {
  if (!sentenceSegmenter) return text
  // Format each existing line separately so authored paragraphs and blank lines survive.
  return text.replace(/[^\r\n\u0085\u2028\u2029]+/g, (line) => {
    let formatted = ''
    for (const { segment, index } of sentenceSegmenter.segment(line)) {
      // ICU can split before an attached Korean particle in phrases like “왜?”라는 의문.
      const continuesQuote = /["'”’」』]$/.test(formatted) && /^[가-힣]/.test(segment)
      if (index > 0 && !continuesQuote) formatted = formatted.trimEnd() + '\n'
      formatted += segment
    }
    return formatted
  })
}

function DisclosureContent({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  const reducedMotion = useReducedMotion() === true
  return <AnimatePresence initial={false}>{open ? (
    <motion.div id={id} initial={reducedMotion ? false : { height: 0, opacity: 0, y: -4 }} animate={{ height: 'auto', opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { height: 0, opacity: 0, y: -4 }} transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' }} className="overflow-hidden">
      {children}
    </motion.div>
  ) : null}</AnimatePresence>
}

function DisclosureChevron({ open }: { open: boolean }) {
  return <ChevronDown aria-hidden size={16} className={`shrink-0 text-white/50 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
}

export function ReferenceIndividualView({ analysis, showEmbed = true, onSeek }: { analysis: ReferenceAnalysisView; showEmbed?: boolean; onSeek?: (seconds: number) => void }) {
  const id = useId()
  const result = analysis.result
  // Open one stage by default; linked transcripts stay separate even for a single long stage.
  const [openStages, setOpenStages] = useState<Record<string, boolean>>({})
  const [openDisclosures, setOpenDisclosures] = useState<Record<string, boolean>>({})
  const [activeTab, setActiveTab] = useState<'analysis' | 'transcript'>('analysis')
  const panelRefs = useRef<Record<'analysis' | 'transcript', HTMLDivElement | null>>({ analysis: null, transcript: null })
  const tabRefs = useRef<Record<'analysis' | 'transcript', HTMLButtonElement | null>>({ analysis: null, transcript: null })
  const scrollPositions = useRef({ analysis: 0, transcript: 0 })
  const selectTab = (tab: 'analysis' | 'transcript') => {
    if (tab === activeTab) return
    scrollPositions.current[activeTab] = panelRefs.current[activeTab]?.scrollTop ?? 0
    setActiveTab(tab)
  }
  // Both panels stay mounted for disclosures; restore offsets after hidden panels regain layout.
  useLayoutEffect(() => {
    const panel = panelRefs.current[activeTab]
    if (panel) panel.scrollTop = scrollPositions.current[activeTab]
  }, [activeTab])
  if (analysis.timestampValidationError) return <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">분석 결과의 타임스탬프를 검증하지 못했습니다.</p>
  if (!result) return null
  const scenesById = new Map(result.scenes.map((scene) => [scene.id, scene]))
  const summaryId = `${id}-summary`
  const frameworkId = `${id}-framework`
  const transcriptId = `${id}-transcript`
  const allStagesOpen = result.frameworkStages.every((stage, index) => openStages[stage.id] ?? index === 0)
  const toggleDisclosure = (key: string) => setOpenDisclosures((current) => ({ ...current, [key]: !current[key] }))
  const timecode = (startSec: number, endSec: number) => <ReferenceTimecode startTimeSec={startSec} endTimeSec={endSec} platform={analysis.platform} platformVideoId={analysis.platformVideoId} onSeek={onSeek} tooltipDirection="right" />

  return (
    <div className={`flex min-h-0 flex-col ${showEmbed ? 'gap-6' : 'h-full'}`}>
      {showEmbed ? <ReferenceEmbed platform={analysis.platform} platformVideoId={analysis.platformVideoId} /> : null}
      <div className={`flex min-h-0 flex-col ${showEmbed ? 'h-[min(760px,80dvh)]' : 'flex-1'}`}>
        <div role="tablist" aria-label="분석 내용" className="mb-5 flex shrink-0 gap-1 self-start rounded-xl border border-white/10 bg-[#16191c] p-1">
          {([{ key: 'analysis', label: '분석' }, { key: 'transcript', label: '전체 스크립트' }] as const).map(({ key, label }) => <button key={key} ref={(element) => { tabRefs.current[key] = element }} type="button" role="tab" id={`${id}-tab-${key}`} aria-controls={`${id}-panel-${key}`} aria-selected={activeTab === key} tabIndex={activeTab === key ? 0 : -1} onClick={() => selectTab(key)} onKeyDown={(event) => {
            let next: 'analysis' | 'transcript'
            if (event.key === 'Home') next = 'analysis'
            else if (event.key === 'End') next = 'transcript'
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = key === 'analysis' ? 'transcript' : 'analysis'
            else return
            event.preventDefault()
            selectTab(next)
            tabRefs.current[next]?.focus({ preventScroll: true })
          }} className={`rounded-lg px-4 py-2 font-14-md transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight ${activeTab === key ? 'bg-white/10 text-white shadow-sm' : 'text-white/50 hover:text-white/80'}`}>{label}</button>)}
        </div>
        <div ref={(element) => { panelRefs.current.analysis = element }} id={`${id}-panel-analysis`} role="tabpanel" aria-labelledby={`${id}-tab-analysis`} tabIndex={0} hidden={activeTab !== 'analysis'} onScroll={(event) => { if (activeTab === 'analysis') scrollPositions.current.analysis = event.currentTarget.scrollTop }} className="min-h-0 flex-1 space-y-8 overflow-y-auto pb-[8vh] pr-4 scrollbar-hide">
      <ReferenceSourceMetadata platform={analysis.platform} platformVideoId={analysis.platformVideoId} durationSec={analysis.durationSec} sourceMetadata={analysis.sourceMetadata} />
      <section id={summaryId} aria-labelledby={`${summaryId}-title`} className="scroll-mt-6">
        <h2 id={`${summaryId}-title`} className="flex items-center gap-2 font-18-bd text-white"><ClipboardList aria-hidden size={18} className="text-highlight" />핵심 요약</h2>
        <div className="mt-4 rounded-xl border border-white/15 bg-[#202326] p-5 sm:p-6">
          <p className="whitespace-pre-wrap font-16-md leading-relaxed text-white">{withSentenceBreaks(result.videoSummary.content)}</p>
          <p className="mt-4 whitespace-pre-wrap border-t border-white/10 pt-4 font-14-rg leading-relaxed text-white/70">{withSentenceBreaks(result.videoSummary.flow)}</p>
          <ol className="mt-4 space-y-2 font-14-rg leading-relaxed text-white/80">
            {result.videoSummary.threeLineSummary.map((line, index) => <li key={`${index}-${line}`} className="flex gap-3"><span className="text-highlight">{index + 1}.</span><span className="whitespace-pre-wrap">{withSentenceBreaks(line)}</span></li>)}
          </ol>
        </div>
      </section>
      <section id={frameworkId} aria-labelledby={`${frameworkId}-title`} className="scroll-mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`${frameworkId}-title`} className="flex items-center gap-2 font-18-bd text-white"><Layers3 aria-hidden size={18} className="text-highlight" />영상 프레임워크 <span className="font-12-rg text-white/50">{result.frameworkStages.length}개 구간</span></h2>
          {result.frameworkStages.length > 0 ? <button type="button" aria-controls={result.frameworkStages.map((_, index) => `${id}-stage-${index}`).join(' ')} aria-expanded={allStagesOpen} onClick={() => setOpenStages(Object.fromEntries(result.frameworkStages.map((stage) => [stage.id, !allStagesOpen])))} className="rounded-md border border-white/20 px-3 py-1.5 font-12-md text-white/75 hover:border-white/40 hover:text-white">{allStagesOpen ? '모두 접기' : '모두 펼치기'}</button> : null}
        </div>
        <div className="space-y-3">{result.frameworkStages.map((stage, index) => {
          const linkedTranscriptSegments = result.transcriptSegments.filter((segment) => stage.transcriptSegmentIds.includes(segment.id))
          const linkedScenes = stage.sceneIds.flatMap((sceneId) => {
            const scene = scenesById.get(sceneId)
            return scene ? [scene] : []
          })
          const stageId = `${id}-stage-${index}`
          const scriptId = `${stageId}-script`
          const sceneId = `${stageId}-scenes`
          const isOpen = openStages[stage.id] ?? index === 0
          const isScriptOpen = openDisclosures[scriptId] ?? false
          const isSceneOpen = openDisclosures[sceneId] ?? false
          return <article key={stage.id} className={`rounded-xl border bg-[#1c1f22] ${isOpen ? 'border-white/25' : 'border-white/10'}`}>
            <h3>
              <button type="button" aria-expanded={isOpen} aria-controls={stageId} onClick={() => setOpenStages((current) => ({ ...current, [stage.id]: !isOpen }))} className="flex w-full items-center gap-3 p-4 text-left sm:gap-4 sm:p-5">
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg font-12-md ${isOpen ? 'bg-highlight/15 text-highlight' : 'bg-white/5 text-white/50'}`}>{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1"><span className="block font-16-bd leading-relaxed text-white">{stage.name}</span><span className="mt-1 block font-12-rg leading-relaxed text-white/55">{stage.role}</span></span>
                <span className="hidden shrink-0 font-12-rg tabular-nums text-white/50 sm:block">{formatReferenceTime(stage.startSec)}–{formatReferenceTime(stage.endSec)}</span>
                <DisclosureChevron open={isOpen} />
              </button>
            </h3>
            <DisclosureContent id={stageId} open={isOpen}>
              <div className="px-4 pb-5 sm:px-5">
                <div className="mb-3 sm:hidden">{timecode(stage.startSec, stage.endSec)}</div>
                <p className="whitespace-pre-wrap font-14-rg leading-relaxed text-white/75">{stage.contentSummary}</p>
                <div className="mt-5 border-l-2 border-highlight/60 pl-4">
                  <h4 className="font-13-md text-highlight">연출 해석</h4>
                  <p className="mt-2 whitespace-pre-wrap font-14-rg leading-relaxed text-white/90">{withSentenceBreaks(stage.integratedInterpretation)}</p>
                  <div className="mt-4 space-y-3">
                    {stage.videoEvidence.map((evidence, evidenceIndex) => <div key={`${evidence.referenceAnalysisId}-${evidence.frameworkStageId}-${evidence.startSec}-${evidence.endSec}-${evidenceIndex}`}>
                      <p className="font-12-md text-white/55">근거 {evidenceIndex + 1} · {timecode(evidence.startSec, evidence.endSec)}</p>
                      <p className="mt-1 whitespace-pre-wrap font-14-rg leading-relaxed text-white/70">{evidence.observation}</p>
                    </div>)}
                  </div>
                </div>
                {linkedTranscriptSegments.length > 0 ? <div className="mt-5 rounded-lg border border-white/10 bg-black/10">
                  <button type="button" aria-expanded={isScriptOpen} aria-controls={scriptId} onClick={() => toggleDisclosure(scriptId)} className="flex w-full items-center gap-3 p-3 text-left font-13-md text-white/80"><span>사용된 스크립트</span><span className="flex-1 font-12-rg text-white/45">{linkedTranscriptSegments.length}개 대사</span><span className="font-12-rg text-white/55">{isScriptOpen ? '접기' : '펼치기'}</span><DisclosureChevron open={isScriptOpen} /></button>
                  <DisclosureContent id={scriptId} open={isScriptOpen}><div className="divide-y divide-white/10 px-3">{linkedTranscriptSegments.map((segment) => <div key={segment.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 py-3">{timecode(segment.startSec, segment.endSec)}<p className="whitespace-pre-wrap font-14-rg leading-relaxed text-white/75">{segment.text}</p></div>)}</div></DisclosureContent>
                </div> : null}
                {linkedScenes.length > 0 ? <div className="mt-3 border-t border-white/10 pt-3">
                  <button type="button" aria-expanded={isSceneOpen} aria-controls={sceneId} onClick={() => toggleDisclosure(sceneId)} className="flex w-full items-center gap-2 text-left font-13-md text-white/60"><DisclosureChevron open={isSceneOpen} /><span>장면 세부정보</span><span className="font-12-rg text-white/40">{linkedScenes.length}개 장면</span></button>
                  <DisclosureContent id={sceneId} open={isSceneOpen}>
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
                  </DisclosureContent>
                </div> : null}
              </div>
            </DisclosureContent>
          </article>
        })}</div>
      </section>
      <p className="font-12-rg leading-relaxed text-white/45">접힌 내용도 전체 분석에 포함됩니다. 기획 프롬프트와 리포트에는 전체 분석이 전달됩니다.</p>
        </div>
        <div ref={(element) => { panelRefs.current.transcript = element }} id={`${id}-panel-transcript`} role="tabpanel" aria-labelledby={`${id}-tab-transcript`} tabIndex={0} hidden={activeTab !== 'transcript'} onScroll={(event) => { if (activeTab === 'transcript') scrollPositions.current.transcript = event.currentTarget.scrollTop }} className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-[8vh] pr-4 scrollbar-hide">
          <section id={transcriptId} aria-labelledby={`${transcriptId}-title`} className="rounded-xl border border-white/15 bg-[#1c1f22]">
            <h2 id={`${transcriptId}-title`} className="flex items-center gap-3 p-5 font-16-bd text-white"><ScrollText aria-hidden size={18} className="text-white/60" /><span>전체 스크립트</span><span className="font-12-rg text-white/45">{result.transcriptSegments.length}개 대사</span></h2>
            {result.transcriptSegments.length > 0 ? <div className="divide-y divide-white/10 px-5">{result.transcriptSegments.map((segment) => <article key={segment.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 py-3">{timecode(segment.startSec, segment.endSec)}<p className="whitespace-pre-wrap font-14-rg leading-relaxed text-white/80">{segment.text}</p></article>)}</div> : <p className="px-5 pb-5 font-14-rg text-white/60">이 영상에는 스크립트가 없습니다.</p>}
          </section>
        </div>
      </div>
    </div>
  )
}
