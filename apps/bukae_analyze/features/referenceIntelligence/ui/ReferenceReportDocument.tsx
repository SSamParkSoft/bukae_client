'use client'

import { type ReactNode } from 'react'
import { Document, Font, Image, Page, StyleSheet, Text, View, type DocumentProps } from '@react-pdf/renderer'
import {
  buildReferenceReportSections,
  formatReferenceTime,
  type ReferenceReportData,
  type ReferenceReportFrameworkItem,
  type ReferenceReportSummary,
  type ReferenceReportTranscriptItem,
} from '../lib/referenceReport'

const FONT_FAMILY = 'NanumGothic'
const PDF_CREATION_DATE = new Date('2020-01-01T00:00:00.000Z')
const PUBLIC_ASSET_PREFIX = typeof window === 'undefined' ? `${process.cwd()}/public` : ''
const LOGO_SRC = `${PUBLIC_ASSET_PREFIX}/logo.svg`

Font.register({
  family: FONT_FAMILY,
  src: `${PUBLIC_ASSET_PREFIX}/fonts/NanumGothic-Regular.ttf`,
  fontWeight: 400,
})

Font.register({
  family: FONT_FAMILY,
  src: `${PUBLIC_ASSET_PREFIX}/fonts/NanumGothic-Bold.ttf`,
  fontWeight: 700,
})

const styles = StyleSheet.create({
  page: {
    paddingBottom: 26,
    paddingTop: 0,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    lineHeight: 1.5,
    color: '#202124',
  },
  pageContent: {
    paddingHorizontal: 34,
    paddingTop: 34,
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 34,
    backgroundColor: '#171717',
  },
  logo: {
    width: 78,
    height: 24,
  },
  headerMetadata: {
    width: '62%',
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    fontWeight: 700,
    color: '#ffffff',
  },
  headerMeta: {
    marginTop: 2,
    fontFamily: FONT_FAMILY,
    fontSize: 7,
    color: '#b9c4c3',
  },
  section: {
    marginTop: 10,
    fontFamily: FONT_FAMILY,
  },
  summaryCover: {
    fontFamily: FONT_FAMILY,
  },
  summaryMetaList: {
    marginTop: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#d1d5db',
    paddingBottom: 3,
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    fontWeight: 700,
    color: '#111827',
  },
  summaryCard: {
    marginTop: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#5fbdb5',
    padding: 14,
    backgroundColor: '#e7f7f5',
  },
  summaryEyebrow: {
    fontFamily: FONT_FAMILY,
    fontSize: 8,
    fontWeight: 700,
    color: '#357d77',
  },
  summaryTitle: {
    marginTop: 4,
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: 700,
    color: '#173a37',
  },
  summaryBulletRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  summaryBulletMarker: {
    width: 10,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    color: '#3e625f',
  },
  summaryBullet: {
    flexGrow: 1,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    color: '#3e625f',
  },
  summaryContent: {
    marginTop: 10,
  },
  frameworkChapterHeader: {
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#d1d5db',
  },
  interpretationSection: {
    marginTop: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#5fbdb5',
    padding: 10,
    backgroundColor: '#e7f7f5',
    fontFamily: FONT_FAMILY,
  },
  evidenceCard: {
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#d7efec',
    borderRadius: 4,
    padding: 7,
    backgroundColor: '#f5fbfa',
  },
  sceneCard: {
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 4,
    padding: 7,
    backgroundColor: '#ffffff',
  },
  quoteBlock: {
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#a8d8d2',
    paddingLeft: 8,
  },
  body: {
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    color: '#374151',
  },
  bullet: {
    marginBottom: 4,
    paddingLeft: 8,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    color: '#374151',
  },
  card: {
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 4,
    padding: 6,
    fontFamily: FONT_FAMILY,
  },
  cardTitle: {
    marginBottom: 3,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    fontWeight: 700,
    color: '#111827',
  },
  label: {
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    fontWeight: 700,
    color: '#4b5563',
  },
  small: {
    marginTop: 2,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#4b5563',
  },
  relatedTranscript: {
    marginTop: 2,
  },
  relatedTranscriptRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  relatedTranscriptBullet: {
    width: 8,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#4b5563',
  },
  relatedTranscriptText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#4b5563',
  },
  frameworkRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 7,
    borderLeftWidth: 3,
    borderLeftColor: '#a8d8d2',
    paddingVertical: 7,
    paddingHorizontal: 9,
    backgroundColor: '#ffffff',
  },
  frameworkPrimaryRow: {
    borderLeftColor: '#5fbdb5',
  },
  frameworkNumber: {
    width: 20,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    fontWeight: 700,
    color: '#357d77',
  },
  frameworkContent: {
    flex: 1,
    minWidth: 0,
  },
  frameworkTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  frameworkTimecode: {
    fontFamily: FONT_FAMILY,
    fontSize: 8,
    fontWeight: 700,
    color: '#357d77',
  },
  frameworkRole: {
    marginTop: 4,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#4b5563',
  },
  frameworkList: {
    marginTop: 10,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  styleCard: {
    width: '48%',
    marginBottom: 7,
    padding: 9,
    backgroundColor: '#ffffff',
  },
  overallStyleCard: {
    width: '100%',
    marginBottom: 9,
  },
  styleLabel: {
    fontFamily: FONT_FAMILY,
    fontSize: 8,
    fontWeight: 700,
    color: '#56847f',
  },
  styleObservation: {
    marginTop: 4,
    marginBottom: 5,
  },
  styleObservationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  styleObservationChoice: {
    marginBottom: 4,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    fontWeight: 700,
    color: '#202124',
  },
  styleObservationMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 3,
    marginBottom: 3,
  },
  styleObservationCategoryLabel: {
    fontFamily: FONT_FAMILY,
    fontSize: 8,
    fontWeight: 700,
    color: '#357d77',
  },
  styleObservationLabel: {
    minWidth: 24,
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  styleObservationLabelText: {
    fontFamily: FONT_FAMILY,
    fontSize: 8,
    fontWeight: 700,
    textAlign: 'center',
    color: '#4b5563',
  },
  styleObservationMetaValue: {
    flexGrow: 1,
    minWidth: 0,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#4b5563',
  },
  transcriptRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 7,
    padding: 6,
  },
  transcriptTimecode: {
    width: 70,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    fontWeight: 700,
    color: '#357d77',
  },
  transcriptText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    color: '#374151',
  },
  transcriptList: {
    marginTop: 10,
  },
})

export interface ReferenceReportDocumentProps extends DocumentProps {
  data: ReferenceReportData
}

export function ReferenceReportDocument({ data }: ReferenceReportDocumentProps) {
  const sections = buildReferenceReportSections(data.result)

  return (
    <Document title={`레퍼런스 리포트 - ${data.title}`} author="Bukae" creationDate={PDF_CREATION_DATE} modificationDate={PDF_CREATION_DATE}>
      {hasSummaryContent(sections.summary) ? (
        <Page key="summary" size="A4" style={styles.page} wrap>
          <ReportHeader data={data} pageId="summary" fixed />
          <View style={styles.pageContent}>
            <SummaryCoverSection data={data} summary={sections.summary} />
          </View>
        </Page>
      ) : null}
      {sections.framework.length > 0 ? (
        <Page key="framework" size="A4" style={styles.page} wrap>
          <ReportHeader data={data} pageId="framework" fixed />
          <View style={styles.pageContent}>
            {sections.framework.map((item, index) => (
              <View key={`${item.name}-${item.timecode}-${index}`} {...(index > 0 ? { break: true } : {})}>
                <FrameworkPage item={item} index={index} />
              </View>
            ))}
          </View>
        </Page>
      ) : null}
      {sections.transcript.length > 0 ? (
        <Page key="transcript" size="A4" style={styles.page} wrap>
          <ReportHeader data={data} pageId="transcript" fixed />
          <View style={styles.pageContent}>
            <TranscriptSection items={sections.transcript} />
          </View>
        </Page>
      ) : null}
    </Document>
  )
}

function hasSummaryContent(summary: ReferenceReportSummary): boolean {
  return Boolean(summary.content || summary.flow || summary.points.length)
}

function ReportHeader({ data, pageId, fixed = false }: { data: ReferenceReportData; pageId: string; fixed?: boolean }) {
  return (
    <View key={`header-${pageId}`} fixed={fixed} style={styles.header}>
      {/* @react-pdf/renderer Image has no alt prop. */}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image key={`logo-${pageId}`} src={LOGO_SRC} style={styles.logo} />
      <View key={`metadata-${pageId}`} style={styles.headerMetadata}>
        <Text style={styles.headerTitle}>{data.title}</Text>
        {data.memo ? <Text style={styles.headerMeta}>{data.memo}</Text> : null}
        <Text style={styles.headerMeta}>{data.sourceUrl}</Text>
      </View>
    </View>
  )
}

function ReportSection({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>
}

function SummaryCoverSection({ data, summary }: { data: ReferenceReportData; summary: ReferenceReportSummary }) {
  return (
    <View style={styles.summaryCover}>
      <Text style={styles.summaryEyebrow}>REFERENCE ANALYSIS REPORT</Text>
      <Text style={styles.summaryTitle}>{data.title}</Text>
      <View style={styles.summaryMetaList}>
        {data.sourceUrl ? <Text style={styles.small}>원본 URL: {data.sourceUrl}</Text> : null}
        {data.memo ? <Text style={styles.small}>메모: {data.memo}</Text> : null}
        <Text style={styles.small}>러닝타임: {formatReferenceTime(data.durationSec)}</Text>
      </View>
      {summary.content ? <SummaryBlock title="영상 한눈에 보기" text={summary.content} emphasis /> : null}
      {summary.flow ? <SummaryBlock title="전체 흐름" text={summary.flow} /> : null}
      {summary.points.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>핵심 포인트 3개</Text>
          {summary.points.map((point, index) => (
            <View key={`${point}-${index}`} style={styles.summaryBulletRow}>
              <Text style={styles.summaryBulletMarker}>{index + 1}.</Text>
              <Text style={styles.summaryBullet}>{point}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

function SummaryBlock({ title, text, emphasis = false }: { title: string; text: string; emphasis?: boolean }) {
  return (
    <View style={emphasis ? styles.summaryCard : styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.body}>{text}</Text>
    </View>
  )
}

function TranscriptSection({ items }: { items: ReferenceReportTranscriptItem[] }) {
  return (
    <ReportSection title="전체 스크립트">
      <View style={styles.transcriptList}>
        {items.map((item) => (
          <View key={`${item.timecode}-${item.text}`} style={styles.transcriptRow}>
            <Text style={styles.transcriptTimecode}>{item.timecode}</Text>
            <Text style={styles.transcriptText}>{item.text}</Text>
          </View>
        ))}
      </View>
    </ReportSection>
  )
}

function FrameworkPage({ item, index }: { item: ReferenceReportFrameworkItem; index: number }) {
  return (
    <View>
      <View style={styles.frameworkChapterHeader} wrap={false}>
        <Text style={styles.summaryEyebrow}>FRAMEWORK {String(index + 1).padStart(2, '0')}</Text>
        {item.name ? <Text style={styles.summaryTitle}>{item.name}</Text> : null}
        <View style={styles.frameworkTitleRow}>
          {item.role ? <Text style={styles.frameworkRole}>역할: {item.role}</Text> : null}
          <Text style={styles.frameworkTimecode}>{item.timecode}</Text>
        </View>
      </View>
      {item.contentSummary ? <ReportTextSection title="프레임워크 내용" text={item.contentSummary} /> : null}
      {item.integratedInterpretation ? <ReportTextSection title="연출 해석" text={item.integratedInterpretation} emphasis /> : null}
      {item.evidence.length > 0 ? <EvidenceSection items={item.evidence} /> : null}
      {item.scenes.length > 0 ? <SceneSection items={item.scenes} /> : null}
      {item.transcript.length > 0 ? <RelatedTranscriptSection items={item.transcript} /> : null}
    </View>
  )
}

function ReportTextSection({ title, text, emphasis = false }: { title: string; text: string; emphasis?: boolean }) {
  return (
    <View style={emphasis ? styles.interpretationSection : styles.section} wrap={false}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.body}>{text}</Text>
    </View>
  )
}

function EvidenceSection({ items }: { items: ReferenceReportFrameworkItem['evidence'] }) {
  return (
    <ReportSection title="관찰 근거">
      {items.map((item, index) => (
        <View key={`${item.timecode}-${index}`} style={styles.evidenceCard} wrap={false}>
          <Text style={styles.frameworkTimecode}>{item.timecode}</Text>
          <Text style={styles.body}>{item.observation}</Text>
        </View>
      ))}
    </ReportSection>
  )
}

function SceneSection({ items }: { items: ReferenceReportFrameworkItem['scenes'] }) {
  return (
    <ReportSection title="사용된 장면 해석">
      {items.map((scene, index) => (
        <View key={`${scene.timecode}-${index}`} style={styles.sceneCard} wrap={false}>
          <Text style={styles.frameworkTimecode}>{scene.timecode}</Text>
          <Text style={styles.body}>장면 내용: {scene.subject} · {scene.action} · {scene.visibleContent}</Text>
          <Text style={styles.body}>촬영 방식: {scene.camera} · {scene.framing} · {scene.composition}</Text>
          {scene.captionSignals.length > 0 ? <Text style={styles.body}>자막: {scene.captionSignals.join(', ')}</Text> : null}
          {scene.audioSignals.length > 0 ? <Text style={styles.body}>오디오: {scene.audioSignals.join(', ')}</Text> : null}
          <Text style={styles.body}>서사 역할: {scene.narrativeFunction}</Text>
        </View>
      ))}
    </ReportSection>
  )
}

function RelatedTranscriptSection({ items }: { items: string[] }) {
  return (
    <ReportSection title="관련 대사">
      {items.map((line, index) => (
        <View key={`${line}-${index}`} style={styles.quoteBlock} wrap={false}>
          <Text style={styles.body}>{line}</Text>
        </View>
      ))}
    </ReportSection>
  )
}
