'use client'

import Link from 'next/link'
import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

export default function GlobalError({ error, retry }: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => { Sentry.captureException(error) }, [error])

  // This boundary replaces the root layout; it must work without its CSS or providers.
  return (
    <html lang="ko">
      <head><title>화면을 불러오지 못했어요 · Bukae</title></head>
      <body style={{ margin: 0, background: '#17171b', color: '#fff', fontFamily: 'SUIT, system-ui, sans-serif' }}>
        <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', padding: '48px 24px 100px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, display: 'grid', placeItems: 'center', borderRadius: '50%', border: '1px solid #ffffff1a', background: '#ffffff08', color: '#aefffa', marginBottom: 24 }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v4m0 4h.01" /></svg>
          </div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 500, letterSpacing: '-.04em' }}>화면을 불러오지 못했어요</h1>
          <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.7, color: '#ffffff99' }}>일시적인 문제가 발생했어요.<br />다시 시도하거나 홈으로 이동해 주세요.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 32 }}>
            <button type="button" onClick={retry} style={{ minHeight: 44, minWidth: 112, padding: '10px 20px', borderRadius: 8, border: '1px solid #aefffa', background: '#aefffa', color: '#17171b', font: 'inherit', fontSize: 14, cursor: 'pointer' }}>새로고침</button>
            <Link href="/" style={{ minHeight: 44, minWidth: 112, padding: '10px 20px', boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: '1px solid #ffffff26', background: '#ffffff0a', color: '#fff', textDecoration: 'none', fontSize: 14 }}>홈으로</Link>
          </div>
        </main>
      </body>
    </html>
  )
}
