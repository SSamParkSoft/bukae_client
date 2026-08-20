'use client'

import { type ReactNode } from 'react'
import { Document, Font, Image, Page, StyleSheet, Text, View, type DocumentProps } from '@react-pdf/renderer'
import {
  buildReferenceReportSections,
  type ReferenceReportData,
  type ReferenceReportFrameworkItem,
  type ReferenceReportStyleItem,
  type ReferenceReportTranscriptItem,
} from '../lib/referenceReport'

const FONT_FAMILY = 'NanumGothic'
const PDF_CREATION_DATE = new Date('2020-01-01T00:00:00.000Z')

Font.register({
  family: FONT_FAMILY,
  src: '/fonts/NanumGothic-Regular.ttf',
  fontWeight: 400,
})

Font.register({
  family: FONT_FAMILY,
  src: '/fonts/NanumGothic-Bold.ttf',
  fontWeight: 700,
})

const styles = StyleSheet.create({
  page: {
    paddingBottom: 26,
    paddingTop: 82,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    lineHeight: 1.5,
    color: '#202124',
  },
  pageContent: {
    paddingHorizontal: 34,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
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
    justifyContent: 'space-between',
    gap: 5,
    marginBottom: 4,
  },
  styleObservationTimecode: {
    fontFamily: FONT_FAMILY,
    fontSize: 8,
    fontWeight: 700,
    color: '#357d77',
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
      <ReportPage data={data}>
        {sections.summary.length > 0 ? <SummarySection items={sections.summary} /> : null}
        {sections.style.length > 0 ? <StyleSection items={sections.style} /> : null}
      </ReportPage>
      <ReportPage data={data}>
        {sections.framework.length > 0 ? <FrameworkSection items={sections.framework} /> : null}
      </ReportPage>
      <ReportPage data={data}>
        {sections.transcript.length > 0 ? <TranscriptSection items={sections.transcript} /> : null}
      </ReportPage>
    </Document>
  )
}

function ReportPage({ data, children }: { data: ReferenceReportData; children: ReactNode }) {
  return <Page size="A4" style={styles.page} wrap><ReportHeader data={data} /><View style={styles.pageContent}>{children}</View></Page>
}

function ReportHeader({ data }: { data: ReferenceReportData }) {
  return (
    <View fixed style={styles.header}>
      <Image src="/logo.svg" style={styles.logo} />
      <View style={styles.headerMetadata}>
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

function SummarySection({ items }: { items: string[] }) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryEyebrow}>ANALYSIS SUMMARY</Text>
      <Text style={styles.summaryTitle}>분석 요약</Text>
      <View style={styles.summaryContent}>
        {items.map((item, index) => (
          <View key={`${item}-${index}`} style={styles.summaryBulletRow}>
            <Text style={styles.summaryBulletMarker}>•</Text>
            <Text style={styles.summaryBullet}>{item}</Text>
          </View>
        ))}
      </View>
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

function FrameworkSection({ items }: { items: ReferenceReportFrameworkItem[] }) {
  return (
    <ReportSection title="영상 프레임워크">
      <View style={styles.frameworkList}>
        {items.map((item, index) => (
          <View key={`${item.name}-${index}`} style={[styles.frameworkRow, index === 0 ? styles.frameworkPrimaryRow : undefined]}>
            <Text style={styles.frameworkNumber}>{String(index + 1).padStart(2, '0')}</Text>
            <View style={styles.frameworkContent}>
              <View style={styles.frameworkTitleRow}>
                {item.name ? <Text style={styles.cardTitle}>{item.name}</Text> : null}
                <Text style={styles.frameworkTimecode}>{item.timecode}</Text>
              </View>
              {item.role ? <Text style={styles.small}><Text style={styles.label}>역할: </Text>{item.role}</Text> : null}
              {item.contentSummary ? <Text style={styles.small}><Text style={styles.label}>내용: </Text>{item.contentSummary}</Text> : null}
              {item.transcript.length > 0 ? (
                <View style={styles.relatedTranscript}>
                  <Text style={styles.label}>관련 대사</Text>
                  {item.transcript.map((line, lineIndex) => (
                    <View key={`${line}-${lineIndex}`} style={styles.relatedTranscriptRow}>
                      <Text style={styles.relatedTranscriptBullet}>•</Text>
                      <Text style={styles.relatedTranscriptText}>{line}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </ReportSection>
  )
}

function StyleSection({ items }: { items: ReferenceReportStyleItem[] }) {
  const overallStyle = items.find((item) => item.label === '전체 스타일')
  const stageStyles = items.filter((item) => item.label !== '전체 스타일')

  return (
    <ReportSection title="영상 스타일">
      {overallStyle ? (
        <View style={[styles.styleCard, styles.overallStyleCard]}>
          <Text style={styles.styleLabel}>{overallStyle.label.toUpperCase()}</Text>
          {overallStyle.values.map((value, index) => {
            const separatorIndex = value.indexOf(': ')
            const label = separatorIndex >= 0 ? value.slice(0, separatorIndex) : null
            const description = separatorIndex >= 0 ? value.slice(separatorIndex + 2) : value

            return <Text key={`${value}-${index}`} style={styles.small}>{label ? <Text style={styles.label}>{label}: </Text> : null}{description}</Text>
          })}
        </View>
      ) : null}
      <View style={styles.styleGrid}>
        {stageStyles.map((item, index) => (
          <View key={`${item.label}-${index}`} style={styles.styleCard}>
            <Text style={styles.styleLabel}>{item.label.toUpperCase()}</Text>
            {item.observations?.map((observation, observationIndex) => (
              <View key={`${observation.timecode}-${observationIndex}`} style={styles.styleObservation}>
                <View style={styles.styleObservationHeader}>
                  <Text style={styles.styleObservationCategoryLabel}>{observation.categoryLabel}</Text>
                  <Text style={styles.styleObservationTimecode}>{observation.timecode}</Text>
                </View>
                {observation.choice ? <Text style={styles.styleObservationChoice}>{observation.choice}</Text> : null}
                {observation.effect ? <View style={styles.styleObservationMetaRow}><View style={styles.styleObservationLabel}><Text style={styles.styleObservationLabelText}>효과</Text></View><Text style={styles.styleObservationMetaValue}>{observation.effect}</Text></View> : null}
                {observation.pattern ? <View style={styles.styleObservationMetaRow}><View style={styles.styleObservationLabel}><Text style={styles.styleObservationLabelText}>패턴</Text></View><Text style={styles.styleObservationMetaValue}>{observation.pattern}</Text></View> : null}
              </View>
            ))}
          </View>
        ))}
      </View>
    </ReportSection>
  )
}
