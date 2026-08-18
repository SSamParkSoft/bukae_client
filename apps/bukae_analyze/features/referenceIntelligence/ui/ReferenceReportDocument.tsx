'use client'

import { Document, Font, Page, StyleSheet, Text, View, type DocumentProps } from '@react-pdf/renderer'
import type { ReferenceReportData } from '../lib/referenceReport'
import { buildReferenceReportSections } from '../lib/referenceReport'

const FONT_FAMILY = 'NanumGothic'
const PDF_CREATION_DATE = new Date('2020-01-01T00:00:00.000Z')

Font.register({
  family: FONT_FAMILY,
  src: '/fonts/NanumGothic-Regular.ttf',
})

const styles = StyleSheet.create({
  page: {
    paddingBottom: 26,
    paddingHorizontal: 34,
    paddingTop: 26,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    lineHeight: 1.5,
    color: '#202124',
  },
  title: {
    marginBottom: 5,
    fontFamily: FONT_FAMILY,
    fontSize: 20,
    fontWeight: 700,
    color: '#111827',
  },
  metadata: {
    marginBottom: 4,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#4b5563',
  },
  url: {
    marginBottom: 16,
    fontFamily: FONT_FAMILY,
    fontSize: 9,
    color: '#2563eb',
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
})

export interface ReferenceReportDocumentProps extends DocumentProps {
  data: ReferenceReportData
}

export function ReferenceReportDocument({ data }: ReferenceReportDocumentProps) {
  const sections = buildReferenceReportSections(data.result)

  return (
    <Document title={`레퍼런스 리포트 - ${data.title}`} author="Bukae" creationDate={PDF_CREATION_DATE} modificationDate={PDF_CREATION_DATE}>
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.title}>{data.title}</Text>
        <Text style={styles.metadata}>레퍼런스 리포트</Text>
        <Text style={styles.url}>{data.sourceUrl}</Text>

        {data.memo ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>메모</Text>
            <Text style={styles.body}>{data.memo}</Text>
          </View>
        ) : null}

        {sections.summary.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>분석 요약</Text>
            {sections.summary.map((item, index) => <Text key={`${item}-${index}`} style={styles.bullet}>- {item}</Text>)}
          </View>
        ) : null}

        {sections.transcript.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>트랜스크립트</Text>
            {sections.transcript.map((item) => (
              <View key={`${item.timecode}-${item.text}`} style={styles.card}>
                <Text style={styles.label}>{item.timecode}</Text>
                <Text style={styles.body}>{item.text}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {sections.framework.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>프레임워크 분석</Text>
            {sections.framework.map((item, index) => (
              <View key={`${item.name}-${index}`} style={styles.card}>
                {item.name ? <Text style={styles.cardTitle}>{item.name}</Text> : null}
                {item.role ? <Text style={styles.small}><Text style={styles.label}>역할: </Text>{item.role}</Text> : null}
                {item.contentSummary ? <Text style={styles.small}><Text style={styles.label}>내용: </Text>{item.contentSummary}</Text> : null}
                {item.transcript.length > 0 ? <Text style={styles.small}><Text style={styles.label}>관련 대사: </Text>{item.transcript.join(' ')}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {sections.style.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>스타일 분석</Text>
            {sections.style.map((item, index) => (
              <View key={`${item.label}-${index}`} style={styles.card}>
                <Text style={styles.cardTitle}>{item.label}</Text>
                {item.values.map((value, valueIndex) => <Text key={`${value}-${valueIndex}`} style={styles.small}>- {value}</Text>)}
              </View>
            ))}
          </View>
        ) : null}

        {sections.prompt ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>프롬프트 / 추천사항</Text>
            <Text style={styles.body}>{sections.prompt}</Text>
          </View>
        ) : null}
      </Page>
    </Document>
  )
}
