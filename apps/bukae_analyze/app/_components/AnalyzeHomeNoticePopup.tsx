'use client'

import { useEffect, useState } from 'react'
import { confirmAnalysisNotice, hasConfirmedAnalysisNotice } from '@/lib/storage/analysisNoticeStorage'

const KOREA_TIME_ZONE = 'Asia/Seoul'

function getKoreanDateLabel(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOREA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function getCurrentKoreanDateParts(date = new Date()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: KOREA_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date)

  const getPart = (type: string) => Number(parts.find((part) => part.type === type)?.value)

  return {
    year: getPart('year'),
    month: getPart('month'),
    day: getPart('day'),
  }
}

function getDelayUntilNextKoreanDate(date = new Date()): number {
  const { year, month, day } = getCurrentKoreanDateParts(date)
  const nextKoreanMidnight = Date.UTC(year, month - 1, day + 1, -9)

  return Math.max(1000, nextKoreanMidnight - date.getTime())
}

export function AnalyzeHomeNoticePopup() {
  const [isOpen, setIsOpen] = useState(false)
  const [koreanDate, setKoreanDate] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsOpen(!hasConfirmedAnalysisNotice())
    }, 0)

    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    let nextDateTimer: number | null = null

    const updateKoreanDate = () => {
      const now = new Date()
      setKoreanDate(getKoreanDateLabel(now))
      nextDateTimer = window.setTimeout(updateKoreanDate, getDelayUntilNextKoreanDate(now))
    }

    const initialTimer = window.setTimeout(updateKoreanDate, 0)

    return () => {
      window.clearTimeout(initialTimer)
      if (nextDateTimer !== null) {
        window.clearTimeout(nextDateTimer)
      }
    }
  }, [])

  const handleConfirm = () => {
    confirmAnalysisNotice()
    setIsOpen(false)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/70 px-5 py-8 backdrop-blur-[6px]">
      <section
        aria-modal="true"
        aria-labelledby="analysis-notice-title"
        role="dialog"
        className="w-full max-w-[460px] rounded-lg border border-white/10 bg-white/10 p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="analysis-notice-title" className="font-24-md text-white">
            영상 분석 안내
          </h2>
          <span className="rounded-full border border-highlight/30 bg-highlight/10 px-3 py-1 font-12-md text-highlight">
            공지
          </span>
        </div>
        <div className="space-y-3 font-16-rg text-white/75">
          <p>현재 영상 분석 기능은 더 안정적으로 이용하실 수 있도록 계속 개선 중입니다.😅</p>
          <div className="rounded-lg border border-highlight/40 bg-highlight/10 px-4 py-3 text-highlight">
            <p className="font-16-md">분석할 영상은 1분 30초 이하로 추가해 주세요.🙏🙏</p>
            <p className="mt-1 font-14-rg text-highlight/80">
              영상이 길면 분석이 실패하거나 결과 생성이 원활하지 않을 수 있습니다.
            </p>
          </div>
          <p>
            분석이 실패하거나 멈춘 경우에는 새 프로젝트를 만든 뒤 다시 진행해 주세요. 새 프로젝트에서는
            정상적으로 이용하실 수 있습니다.😄
          </p>
          <p>불편을 드릴 수 있는 점 양해 부탁드립니다.🙇‍♂️</p>
        </div>
        <div className="mt-6 rounded-lg border border-white/10 bg-white/5 px-4 py-3">
          <p className="font-12-rg text-white/50">업데이트 일자</p>
          <p className="mt-1 font-16-md text-white">{koreanDate || '---- -- --'}</p>
        </div>
        <button
          type="button"
          onClick={handleConfirm}
          className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-full bg-highlight px-4 font-14-sm text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          확인했어요
        </button>
      </section>
    </div>
  )
}
