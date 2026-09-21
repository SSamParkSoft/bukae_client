import React from 'react'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

const size = { width: 1200, height: 630 }

async function generateSocialImage() {
  const publicDir = join(process.cwd(), 'public')
  const [font, logo, report, prompt] = await Promise.all([
    readFile(join(publicDir, 'fonts/NanumGothic-Bold.ttf')),
    readFile(join(publicDir, 'bukae_favicon_light.svg')),
    readFile(join(publicDir, 'landing/report-preview.png')),
    readFile(join(publicDir, 'landing/prompt-preview.png')),
  ])

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#101012', color: '#f2f2f2', fontFamily: 'NanumGothic', padding: 60, position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', width: 620, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 40 }}>
            {/* ImageResponse renders embedded image bytes directly. */}
            <img src={`data:image/svg+xml;base64,${logo.toString('base64')}`} width={44} height={44} alt="" />
            <span>bukae</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', fontSize: 56, letterSpacing: -3 }}>저장해둔 레퍼런스,</div>
            <div style={{ display: 'flex', fontSize: 64, letterSpacing: -3, color: '#b8faf6' }}>새로운 기획으로.</div>
            <div style={{ display: 'flex', fontSize: 23, color: '#b5b5bd', marginTop: 14 }}>AI 숏폼 레퍼런스 분석 · 기획인사이트</div>
          </div>
          <div style={{ display: 'flex', fontSize: 19, color: '#a1a1a8' }}>bukae.co.kr</div>
        </div>
        <div style={{ display: 'flex', position: 'absolute', left: 736, top: 62, width: 290, height: 372, flexDirection: 'column', border: '1px solid #424248', borderRadius: 16, overflow: 'hidden', transform: 'rotate(-7deg)', background: '#19191c' }}>
          <div style={{ display: 'flex', padding: '18px 20px', fontSize: 18 }}>레퍼런스 분석 리포트</div>
          <div style={{ display: 'flex', overflow: 'hidden', background: '#fff', height: 314 }}>
            <img src={`data:image/png;base64,${report.toString('base64')}`} width={290} height={318} style={{ marginTop: -34 }} alt="실제 레퍼런스 분석 리포트" />
          </div>
        </div>
        <div style={{ display: 'flex', position: 'absolute', left: 860, top: 278, width: 282, height: 300, flexDirection: 'column', border: '1px solid #5b6867', borderRadius: 16, overflow: 'hidden', transform: 'rotate(5deg)', background: '#19191c' }}>
          <div style={{ display: 'flex', padding: '18px 20px', fontSize: 18, color: '#b8faf6' }}>내 콘텐츠로 이어갈 프롬프트</div>
          <img src={`data:image/png;base64,${prompt.toString('base64')}`} width={282} height={287} alt="실제 기획용 프롬프트" />
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'NanumGothic', data: new Uint8Array(font).buffer, weight: 700, style: 'normal' }] },
  )
}

void generateSocialImage().then(async (response) => {
  const output = join(process.cwd(), 'public/og/landing.png')
  await mkdir(join(process.cwd(), 'public/og'), { recursive: true })
  await writeFile(output, Buffer.from(await response.arrayBuffer()))
  process.stdout.write(`Generated ${output}\n`)
}).catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
