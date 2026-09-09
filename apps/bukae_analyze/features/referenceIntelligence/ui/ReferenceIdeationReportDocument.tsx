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
  card: { marginTop: 8, padding: 8, borderLeftWidth: 2, borderLeftColor: '#a8d8d2' },
  footer: { position: 'absolute', bottom: 10, left: 34, right: 34, height: 24, fontSize: 8, textAlign: 'right', color: '#4b5563' },
})

function ReportPage({ chapter, children }: { chapter: string; children: ReactNode }) {
  return (
    <Page size="A4" style={styles.page} wrap>
      <View style={styles.header} fixed>
        {/* @react-pdf/renderer Image has no alt prop. */}
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={`${PUBLIC_ASSET_PREFIX}/logo.svg`} style={styles.logo} />
        <Text style={styles.headerText}>공통분석 리포트 · {chapter}</Text>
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

function IdeaContent({ idea }: { idea: ReferenceIdeationIdea }) {
  return (
    <>
      <Text style={styles.title}>{idea.title}</Text>
      <View style={styles.emphasis}><Text style={styles.body}>{idea.direction}</Text></View>
      {idea.type === 'TOPIC_STYLE_TRANSFER' ? (
        <>
          <Paragraph title="기획 설명" text={idea.explanation} />
          <Paragraph title="제작 예시" text={idea.productionExample} />
          <Paragraph title="후킹 예시" text={idea.hookExample} />
        </>
      ) : idea.type === 'FRAMEWORK_APPLICATION' ? (
        <>
          <Paragraph title="공통 프레임워크 설명" text={idea.frameworkExplanation} />
          <Paragraph title="A 레퍼런스 적용" text={idea.sourceApplications.a} />
          <Paragraph title="B 레퍼런스 적용" text={idea.sourceApplications.b} />
          <Paragraph title="확장 설명" text={idea.expansionExplanation} />
          <Paragraph title="확장 예시" text={idea.expansionExample} />
          <Paragraph title="콘텐츠 예시 제목" text={idea.contentExample.title} />
          <Paragraph title="콘텐츠 전개 설명" text={idea.contentExample.developmentExplanation} />
        </>
      ) : (
        <>
          <Paragraph title="원본에서 가져온 원리" text={idea.sourcePrincipleExplanation} />
          <Paragraph title="새로운 포맷 설명" text={idea.newFormatExplanation} />
          {idea.applicationExamples.map((example, index) => <Paragraph key={index} title={`적용 예시 ${index + 1}`} text={example} />)}
          <Paragraph title="공통 전개 설명" text={idea.sharedDevelopmentExplanation} />
          <Paragraph title="후킹 예시" text={idea.hookExample} />
        </>
      )}
      <Paragraph title="기획 도출 과정" text={idea.derivationSummary} />
    </>
  )
}

function SourceAppendix({ source }: { source: ReferenceIdeationReportSource }) {
  const sections = buildReferenceReportSections(source.result)
  const chapter = `부록 ${source.label}`
  const sceneNumber = new Map(source.result.scenes.map((scene, index) => [scene.id, index + 1]))
  return (
    <>
      <ReportPage chapter={chapter}>
        <Text style={styles.eyebrow}>{chapter} · 원본 분석 전체</Text>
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
      {sections.framework.map((stage, index) => (
        <ReportPage key={index} chapter={`${chapter} · 프레임워크 ${index + 1}`}>
          <Text style={styles.eyebrow}>FRAMEWORK {String(index + 1).padStart(2, '0')} · {stage.timecode}</Text>
          <Text style={styles.title}>{stage.name}</Text>
          <Paragraph title="역할" text={stage.role} />
          <Paragraph title="프레임워크 내용" text={stage.contentSummary} />
          <Paragraph title="연출 해석" text={stage.integratedInterpretation} />
          <Section title="관찰 근거">
            {stage.evidence.map((evidence, evidenceIndex) => (
              <View key={evidenceIndex} style={styles.card}>
                <Text style={styles.eyebrow}>{source.label} · {evidence.timecode}</Text>
                <Text style={styles.body}>{evidence.observation}</Text>
              </View>
            ))}
          </Section>
          {source.result.frameworkStages[index]!.sceneIds.length > 0 ? (
            <Paragraph title="연결 장면" text={source.result.frameworkStages[index]!.sceneIds.map((id) => `장면 ${sceneNumber.get(id)}`).join(', ')} />
          ) : null}
          {stage.transcript.length > 0 ? (
            <Section title="관련 대사">{stage.transcript.map((line, lineIndex) => <Text key={lineIndex} style={styles.body}>{line}</Text>)}</Section>
          ) : null}
        </ReportPage>
      ))}
      {source.result.scenes.length > 0 ? (
        <ReportPage chapter={`${chapter} · 전체 장면`}>
          <Text style={styles.title}>전체 장면 분석</Text>
          {source.result.scenes.map((scene, index) => (
            <Section key={scene.id} title={`장면 ${index + 1} · ${formatReferenceTime(scene.startSec)} - ${formatReferenceTime(scene.endSec)}`}>
              <Text style={styles.body}>피사체: {scene.subject}</Text>
              <Text style={styles.body}>행동: {scene.action}</Text>
              <Text style={styles.body}>화면 내용: {scene.visibleContent}</Text>
              <Text style={styles.body}>카메라: {scene.camera}</Text>
              <Text style={styles.body}>프레이밍: {scene.framing}</Text>
              <Text style={styles.body}>구도: {scene.composition}</Text>
              {scene.captionSignals.map((signal, signalIndex) => <Text key={`caption-${signalIndex}`} style={styles.body}>자막: {signal}</Text>)}
              {scene.audioSignals.map((signal, signalIndex) => <Text key={`audio-${signalIndex}`} style={styles.body}>오디오: {signal}</Text>)}
              <Text style={styles.body}>서사 역할: {scene.narrativeFunction}</Text>
            </Section>
          ))}
        </ReportPage>
      ) : null}
      {sections.transcript.length > 0 ? (
        <ReportPage chapter={`${chapter} · 전체 스크립트`}>
          <Text style={styles.title}>전체 스크립트</Text>
          {sections.transcript.map((segment, index) => (
            <View key={index} style={styles.card}>
              <Text style={styles.eyebrow}>{segment.timecode}</Text>
              <Text style={styles.body}>{segment.text}</Text>
            </View>
          ))}
        </ReportPage>
      ) : null}
    </>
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
          {index === 0 ? <Text style={styles.meta}>A: {data.sources[0].title}{'\n'}B: {data.sources[1].title}{'\n'}다음 4개 기획은 원본 분석을 바탕으로 만든 창작 제안입니다.</Text> : null}
          <IdeaContent idea={idea} />
        </ReportPage>
      ))}
      {data.sources.map((source) => <SourceAppendix key={source.label} source={source} />)}
    </Document>
  )
}
