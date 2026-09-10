'use client'

import type { ReactNode } from 'react'
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, type DocumentProps } from '@react-pdf/renderer'
import type { ReferenceIdeationIdea } from '@/lib/types/domain/referenceIdeation'
import type { ReferenceIdeationReportData, ReferenceIdeationReportSource } from '../lib/referenceIdeationReport'
import { buildReferenceReportSections, formatReferenceTime } from '../lib/referenceReport'

const FONT_FAMILY = 'NanumGothic'
const PUBLIC_ASSET_PREFIX = typeof window === 'undefined' ? `${process.cwd()}/public` : ''
const PDF_CREATION_DATE = new Date('2020-01-01T00:00:00.000Z')

Font.register({ family: FONT_FAMILY, src: `${PUBLIC_ASSET_PREFIX}/fonts/NanumGothic-Regular.ttf`, fontWeight: 400 })
Font.register({ family: FONT_FAMILY, src: `${PUBLIC_ASSET_PREFIX}/fonts/NanumGothic-Bold.ttf`, fontWeight: 700 })

const styles = StyleSheet.create({
  page: { paddingTop: 84, paddingBottom: 40, fontFamily: FONT_FAMILY, fontSize: 10, color: '#202124' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 34, backgroundColor: '#171717' },
  logo: { width: 78, height: 24 },
  headerText: { fontSize: 9, color: '#ffffff' },
  // Keep lineHeight on content: dynamic footer re-layout compounds inherited lineHeight.
  content: { paddingHorizontal: 34, fontSize: 10, lineHeight: 1.5 },
  eyebrow: { fontSize: 8, fontWeight: 700, color: '#357d77', marginBottom: 4 },
  title: { fontSize: 18, fontWeight: 700, color: '#173a37', marginBottom: 10 },
  section: { marginTop: 12 },
  sectionTitle: { fontSize: 12, fontWeight: 700, borderBottomWidth: 1, borderBottomColor: '#d1d5db', paddingBottom: 3, marginBottom: 5 },
  body: { color: '#374151', marginBottom: 4 },
  meta: { fontSize: 8, color: '#4b5563', marginBottom: 4 },
  emphasis: { padding: 12, backgroundColor: '#e7f7f5', borderLeftWidth: 4, borderLeftColor: '#5fbdb5', marginVertical: 8 },
  exampleCard: { marginTop: 12, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#dce9e5', backgroundColor: '#f4f9f8' },
  calloutLabel: { fontSize: 9, fontWeight: 700, color: '#357d77', marginBottom: 6 },
  quote: { marginTop: 12, paddingVertical: 8, paddingHorizontal: 12, borderLeftWidth: 3, borderLeftColor: '#5fbdb5' },
  quoteText: { fontSize: 11, color: '#173a37' },
  derivation: { marginTop: 14, padding: 12, borderRadius: 8, backgroundColor: '#edf5f3' },
  applicationRow: { flexDirection: 'row', paddingVertical: 8 },
  applicationDivider: { borderTopWidth: 1, borderTopColor: '#dce9e5' },
  applicationNumber: { width: 26, fontSize: 9, fontWeight: 700, color: '#357d77' },
  applicationText: { flex: 1, color: '#374151' },
  footer: { position: 'absolute', bottom: 10, left: 34, right: 34, height: 24, fontSize: 8, textAlign: 'right', color: '#4b5563' },
})

function ReportPage({ chapter, children }: { chapter: string; children: ReactNode }) {
  return (
    <Page size="A4" style={styles.page} wrap>
      <View style={styles.header} fixed>
        {/* @react-pdf/renderer Image has no alt prop. */}
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={`${PUBLIC_ASSET_PREFIX}/logo.svg`} style={styles.logo} />
        <Text style={styles.headerText}>기획 인사이트 리포트 · {chapter}</Text>
      </View>
      <View style={styles.content}>{children}</View>
      <View fixed style={styles.footer}>
        <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </View>
    </Page>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle} minPresenceAhead={24}>{title}</Text>{children}</View>
}

function Paragraph({ title, text }: { title: string; text: string }) {
  return text ? <Section title={title}><Text style={styles.body}>{text}</Text></Section> : null
}

function ExampleCard({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.exampleCard}><Text style={styles.calloutLabel} minPresenceAhead={24}>{title}</Text>{children}</View>
}

function HookQuote({ text }: { text: string }) {
  return <View style={styles.quote}><Text style={styles.calloutLabel} minPresenceAhead={24}>후킹 예시</Text><Text style={styles.quoteText}>“{text}”</Text></View>
}

function IdeaContent({ idea }: { idea: ReferenceIdeationIdea }) {
  return (
    <>
      <Text style={styles.title}>{idea.title}</Text>
      <View style={styles.emphasis}><Text style={styles.body}>{idea.direction}</Text></View>
      {idea.type === 'TOPIC_STYLE_TRANSFER' ? (
        <>
          <Paragraph title="기획 설명" text={idea.explanation} />
          <ExampleCard title="제작 예시"><Text style={styles.body}>{idea.productionExample}</Text></ExampleCard>
          <HookQuote text={idea.hookExample} />
        </>
      ) : idea.type === 'FRAMEWORK_APPLICATION' ? (
        <>
          <Paragraph title="공통 프레임워크 설명" text={idea.frameworkExplanation} />
          <ExampleCard title="A 레퍼런스 적용"><Text style={styles.body}>{idea.sourceApplications.a}</Text></ExampleCard>
          <ExampleCard title="B 레퍼런스 적용"><Text style={styles.body}>{idea.sourceApplications.b}</Text></ExampleCard>
          <Paragraph title="확장 설명" text={idea.expansionExplanation} />
          <ExampleCard title="확장 예시"><Text style={styles.body}>{idea.expansionExample}</Text></ExampleCard>
          <Paragraph title="콘텐츠 예시 제목" text={idea.contentExample.title} />
          <Paragraph title="콘텐츠 전개 설명" text={idea.contentExample.developmentExplanation} />
        </>
      ) : (
        <>
          <Paragraph title="원본에서 가져온 원리" text={idea.sourcePrincipleExplanation} />
          <Paragraph title="새로운 포맷 설명" text={idea.newFormatExplanation} />
          <ExampleCard title="적용 예시">
            {idea.applicationExamples.map((example, index) => (
              <View key={index} style={index === 0 ? styles.applicationRow : [styles.applicationRow, styles.applicationDivider]}>
                <Text style={styles.applicationNumber}>{String(index + 1).padStart(2, '0')}</Text>
                <Text style={styles.applicationText}>{example}</Text>
              </View>
            ))}
          </ExampleCard>
          <Paragraph title="공통 전개 설명" text={idea.sharedDevelopmentExplanation} />
          <HookQuote text={idea.hookExample} />
        </>
      )}
      <View style={styles.derivation}>
        <Text style={styles.calloutLabel} minPresenceAhead={24}>기획 도출 과정</Text>
        <Text style={styles.body}>{idea.derivationSummary}</Text>
      </View>
    </>
  )
}

function SourceAppendix({ source }: { source: ReferenceIdeationReportSource }) {
  const sections = buildReferenceReportSections(source.result)
  const chapter = `부록 ${source.label}`
  return (
    <ReportPage chapter={chapter}>
      <Text style={styles.eyebrow}>{chapter} · 레퍼런스 요약</Text>
      <Text style={styles.title}>{source.title}</Text>
      <Link src={source.sourceUrl} style={styles.meta}>원본 URL: {source.sourceUrl}</Link>
      <Text style={styles.meta}>플랫폼: {source.platform} · 영상: {source.platformVideoId}</Text>
      <Text style={styles.meta}>러닝타임: {formatReferenceTime(source.durationSec)}</Text>
      {source.createdAt ? <Text style={styles.meta}>분석 생성: {source.createdAt}</Text> : null}
      {source.updatedAt ? <Text style={styles.meta}>분석 갱신: {source.updatedAt}</Text> : null}
      {source.memo ? <Paragraph title="메모" text={source.memo} /> : null}
      <Paragraph title="영상 한눈에 보기" text={sections.summary.content} />
      <Paragraph title="전체 흐름" text={sections.summary.flow} />
      <Section title="핵심 포인트 3개">
        {sections.summary.points.map((point, index) => <Text key={index} style={styles.body}>{index + 1}. {point}</Text>)}
      </Section>
    </ReportPage>
  )
}

export interface ReferenceIdeationReportDocumentProps extends DocumentProps {
  data: ReferenceIdeationReportData
}

export function ReferenceIdeationReportDocument({ data }: ReferenceIdeationReportDocumentProps) {
  const labels = ['A 주제 × B 표현', 'B 주제 × A 표현', '공통 프레임워크 활용', '새로운 포맷']
  return (
    <Document title={data.title} author="Bukae" creationDate={PDF_CREATION_DATE} modificationDate={PDF_CREATION_DATE}>
      {data.ideas.map((idea, index) => (
        <ReportPage key={index} chapter={`기획 ${index + 1}`}>
          <Text style={styles.eyebrow}>기획 {index + 1} · {labels[index]}</Text>
          <IdeaContent idea={idea} />
        </ReportPage>
      ))}
      {data.sources.map((source) => <SourceAppendix key={source.label} source={source} />)}
    </Document>
  )
}
