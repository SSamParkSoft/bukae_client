'use client'

import { useId, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, ChevronDown, Film } from 'lucide-react'
import type { ReferenceIdeation, ReferenceIdeationSource } from '@/lib/types/domain/referenceIdeation'
import { getTentativeEmbedUrl } from '../lib/embed'

const bodyClass = 'whitespace-pre-wrap break-words font-14-rg leading-7 text-white/75'

function IdeaDetails({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const contentId = useId()
  const reduceMotion = useReducedMotion()

  return (
    <div>
      <div id={contentId} aria-hidden={!open} inert={!open}>
        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.25, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="space-y-6 pb-2">{children}</div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <div className="flex justify-end">
        <button type="button" aria-expanded={open} aria-controls={contentId} onClick={() => setOpen((current) => !current)} className="inline-flex min-h-6 items-center gap-1 rounded-md px-1 font-12-md text-highlight/40 transition-colors hover:text-highlight/80 focus-visible:text-highlight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight">
          {open ? '접기' : '자세히 보기'}
          <motion.span aria-hidden animate={{ rotate: open ? 180 : 0 }} transition={{ duration: reduceMotion ? 0 : 0.25 }}><ChevronDown size={16} /></motion.span>
        </button>
      </div>
    </div>
  )
}

function IdeaField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="space-y-2"><h4 className="font-13-md text-white/45">{label}</h4><div className={bodyClass}>{children}</div></div>
}

function IdeaHeading({ label, title, direction }: { label: string; title: string; direction: string }) {
  return (
    <header className="space-y-3">
      <span className="inline-flex rounded-full border border-highlight/25 bg-highlight/10 px-3 py-1 font-12-md text-highlight">{label}</span>
      <h3 className="font-20-bd leading-relaxed text-white">{title}</h3>
      <p className={bodyClass}>{direction}</p>
    </header>
  )
}

function SourceVideo({ source, label, selected }: { source: ReferenceIdeationSource; label: string; selected: boolean }) {
  const [blocked, setBlocked] = useState(false)
  const platform = source.platform
  const embedUrl = (platform === 'YOUTUBE' || platform === 'TIKTOK' || platform === 'INSTAGRAM') && source.platformVideoId
    ? getTentativeEmbedUrl(platform, source.platformVideoId)
    : null

  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl border border-white/15 bg-black" inert={!selected}>
      {embedUrl && !blocked ? (
        <iframe
          key={selected ? 'player' : 'preview'}
          title={`레퍼런스 ${label} ${selected ? '영상' : '미리보기'}`}
          src={embedUrl}
          className={selected ? 'h-full w-full' : 'pointer-events-none h-[500%] w-[500%] origin-top-left scale-[0.2]'}
          allow="encrypted-media; picture-in-picture"
          allowFullScreen={selected}
          tabIndex={selected ? 0 : -1}
          referrerPolicy="strict-origin-when-cross-origin"
          onError={() => setBlocked(true)}
        />
      ) : source.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source.thumbnailUrl} alt={`레퍼런스 ${label}`} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-white/[0.06] p-2 text-center text-white/50">
          <Film aria-hidden size={selected ? 28 : 18} />
          {selected ? <p className="px-4 font-13-rg">영상 미리보기를 사용할 수 없습니다.</p> : null}
        </div>
      )}
    </div>
  )
}

export function ReferenceIdeationView({ ideation }: { ideation: ReferenceIdeation }) {
  const [sourceOrder, setSourceOrder] = useState<string[]>(() => [...ideation.sourceIds])
  const reduceMotion = useReducedMotion()
  const selectedSourceId = sourceOrder[0]
  const result = ideation.result
  if (!result) return null
  const transfer = result.ideas.find((idea) => idea.type === 'TOPIC_STYLE_TRANSFER' && idea.topicSourceId === selectedSourceId)
  const framework = result.ideas[2]
  const format = result.ideas[3]
  const selectedLabel = selectedSourceId === ideation.sourceIds[0] ? 'A' : 'B'

  function selectSource(sourceId: string) {
    setSourceOrder((current) => sourceId === current[0] ? current : [sourceId, ...current.slice(1).filter((id) => id !== sourceId), current[0]])
  }

  return (
    <div className="space-y-6" data-testid="reference-ideation-results">
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(300px,420px)_minmax(0,1fr)]">
        <section aria-label="기획에 사용한 레퍼런스" className="mx-auto w-full max-w-[420px] xl:sticky xl:top-6">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,5fr)] items-start gap-3">
            {ideation.sources.map((source, index) => {
              const selected = source.sourceId === selectedSourceId
              const label = index === 0 ? 'A' : 'B'
              return (
                <motion.div
                  key={source.sourceId}
                  layout
                  transition={{ layout: { duration: reduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] } }}
                  style={{ gridColumn: selected ? 2 : 1, gridRow: selected ? `1 / span ${ideation.sources.length}` : sourceOrder.indexOf(source.sourceId), zIndex: selected ? 1 : 2 }}
                  className="min-w-0 space-y-2"
                >
                  <div className="relative">
                    <SourceVideo source={source} label={label} selected={selected} />
                    {!selected ? <button type="button" aria-label={`레퍼런스 ${label} 선택`} onClick={() => selectSource(source.sourceId)} className="absolute inset-0 rounded-xl border border-white/20 transition-colors hover:border-highlight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-highlight"><span className="absolute bottom-1 left-1 rounded bg-black/80 px-2 py-1 font-12-md text-white">{label}</span></button> : null}
                  </div>
                  {selected ? <div className="flex flex-wrap items-center justify-between gap-2 font-12-md"><p className="text-white/60"><span className="mr-2 text-highlight">레퍼런스 {label}</span>{source.platform === 'YOUTUBE' ? 'YouTube' : source.platform === 'INSTAGRAM' ? 'Instagram' : source.platform === 'TIKTOK' ? 'TikTok' : '영상'}</p>{source.sourceUrl ? <a href={source.sourceUrl} target="_blank" rel="noreferrer" aria-label={`레퍼런스 ${label} 원본 보기`} className="inline-flex items-center gap-1 text-white/55 hover:text-highlight">원본 보기<ArrowUpRight aria-hidden size={14} /></a> : null}</div> : null}
                </motion.div>
              )
            })}
          </div>
        </section>

        <div className="min-w-0 space-y-6 pb-[8vh] pr-4">
          <section aria-label="선택한 레퍼런스 기획" className="rounded-2xl border border-highlight/20 bg-white/[0.04] p-5 sm:p-7">
            {transfer?.type === 'TOPIC_STYLE_TRANSFER' ? (
              <motion.article key={selectedSourceId} initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-3">
                <IdeaHeading label={`${selectedLabel} 주제 × ${selectedLabel === 'A' ? 'B' : 'A'} 표현 방식`} title={transfer.title} direction={transfer.direction} />
                <IdeaDetails>
                  <IdeaField label="기획 설명">{transfer.explanation}</IdeaField>
                  <IdeaField label="제작 예시">{transfer.productionExample}</IdeaField>
                  <div className="rounded-xl border-l-2 border-highlight bg-highlight/[0.06] p-4"><IdeaField label="후킹 문구">{transfer.hookExample}</IdeaField></div>
                  <IdeaField label="도출 요약">{transfer.derivationSummary}</IdeaField>
                </IdeaDetails>
              </motion.article>
            ) : null}
          </section>

          <section aria-label="공통 원리로 확장한 기획" className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.04] px-5 sm:px-7">
            <article className="space-y-3 py-7">
              <IdeaHeading label="공통 프레임워크 활용" title={framework.title} direction={framework.direction} />
              <IdeaField label="공통 프레임워크">{framework.frameworkExplanation}</IdeaField>
              <IdeaDetails>
                <div className="grid gap-4 sm:grid-cols-2"><IdeaField label="레퍼런스 A에서의 적용">{framework.sourceApplications.a}</IdeaField><IdeaField label="레퍼런스 B에서의 적용">{framework.sourceApplications.b}</IdeaField></div>
                <IdeaField label="새로운 소재로 확장">{framework.expansionExplanation}</IdeaField>
                <IdeaField label="확장 예시">{framework.expansionExample}</IdeaField>
                <div className="space-y-3 rounded-xl border border-white/10 bg-black/10 p-4"><h4 className="font-13-md text-highlight">콘텐츠 예시</h4><p className="font-16-bd text-white">{framework.contentExample.title}</p><p className={bodyClass}>{framework.contentExample.developmentExplanation}</p></div>
                <IdeaField label="도출 요약">{framework.derivationSummary}</IdeaField>
              </IdeaDetails>
            </article>
            <article className="space-y-3 py-7">
              <IdeaHeading label="새로운 포맷 제안" title={format.title} direction={format.direction} />
              <IdeaField label="레퍼런스에서 발견한 원리">{format.sourcePrincipleExplanation}</IdeaField>
              <IdeaDetails>
                <IdeaField label="새로운 포맷">{format.newFormatExplanation}</IdeaField>
                <IdeaField label="적용 예시"><ol className="space-y-3">{format.applicationExamples.map((example, index) => <li key={index} className="flex gap-3"><span className="shrink-0 text-highlight/70">{index + 1}.</span><span>{example}</span></li>)}</ol></IdeaField>
                <IdeaField label="공통 전개 방식">{format.sharedDevelopmentExplanation}</IdeaField>
                <div className="rounded-xl border-l-2 border-highlight bg-highlight/[0.06] p-4"><IdeaField label="후킹 문구">{format.hookExample}</IdeaField></div>
                <IdeaField label="도출 요약">{format.derivationSummary}</IdeaField>
              </IdeaDetails>
            </article>
          </section>
        </div>
      </div>
    </div>
  )
}
