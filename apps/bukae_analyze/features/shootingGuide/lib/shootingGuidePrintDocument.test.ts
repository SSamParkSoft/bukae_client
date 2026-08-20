import { describe, expect, it } from 'vitest'
import { buildShootingGuidePrintHtml } from './shootingGuidePrintDocument'
import type { ShootingGuideViewModel } from '@/features/shootingGuide/types/viewModel'

describe('buildShootingGuidePrintHtml', () => {
  it('renders the current Step4 guide and script only', () => {
    const viewModel: ShootingGuideViewModel = {
      scenes: [
        {
          sceneKey: '1-hook-0-3',
          sceneLabel: 'SCENE 1 : hook',
          durationLabel: '0.0s − 3.0s',
          description: '도입',
          visualGuideItems: [
            { label: '화면/피사체', lines: ['인물이 제품을 든다'] },
            { label: '샷 타입', lines: ['클로즈업'] },
            { label: '카메라', lines: ['고정샷'] },
          ],
          audioScriptItems: [
            { label: '스크립트', lines: ['수정된 추천 스크립트'] },
          ],
          fixedOverlayItems: [
            { label: '고정자막', lines: ['수정된 고정자막'] },
          ],
          subtitleScriptItems: [
            { label: '자막', lines: ['PDF에 따로 나오면 안 되는 자막'] },
          ],
          planningBasisItems: [
            { label: 'AI 디렉팅', lines: ['카메라를 보며 말합니다.'], withBullet: true },
          ],
        },
      ],
    }

    const sourceMarkdown = [
      '# 원래 문서',
      '',
      '## 원래 유지되어야 하는 섹션',
      '이 내용은 그대로 나와야 합니다.',
      '',
      '## AI 추천 촬영가이드',
      '| 씬 | 화면/피사체 | 자막 | 카메라 | AI 촬영감독 코멘트 |',
      '| --- | --- | --- | --- | --- |',
      '| SCENE 1 : hook<br>0.0s − 3.0s | 원본 표의 화면값 | 원래 자막 셀 | 원본 표의 카메라값 | 원본 표의 감독값 |',
      '',
      '## 기획 및 산출 근거',
      '감독 코멘트 원문',
      '',
      '## 레퍼런스 매핑',
      '삭제되어야 하는 내용',
      '레퍼런스 매핑: 인라인으로도 삭제',
      '',
      '## 오디오 스크립트',
      '나레이션: 삭제되어야 하는 라벨 나레이션',
      '수정 전 원본 스크립트',
      '자막: 삭제되어야 하는 자막 스크립트',
      '필수멘트: 삭제되어야 하는 필수 멘트',
      '',
      '## 자막 스크립트',
      '섹션 전체가 삭제되어야 합니다.',
    ].join('\n')

    const html = buildShootingGuidePrintHtml(sourceMarkdown, viewModel)

    expect(html).toContain('<title>촬영가이드 & 스크립트</title>')
    expect(html).not.toContain('<title>촬영가이드 & 스크립트 | Bukae(부캐)</title>')
    expect(html).toContain('원래 유지되어야 하는 섹션')
    expect(html).toContain('이 내용은 그대로 나와야 합니다.')
    expect(html).toContain('AI 추천 촬영가이드')
    expect(html).toContain('AI 촬영감독 코멘트')
    expect(html).toContain('<table>')
    expect(html).toContain('화면/피사체')
    expect(html).toContain('카메라')
    expect(html).toContain('<td>0.0s − 3.0s</td>')
    expect(html).toContain('<td>인물이 제품을 든다</td>')
    expect(html).toContain('<td>수정된 추천 스크립트</td>')
    expect(html).toContain('<td>고정샷</td>')
    expect(html).toContain('<td>카메라를 보며 말합니다.</td>')
    expect(html).toContain('SCENE_1')
    expect(html).not.toContain('SCENE 1 : hook')
    expect(html).not.toContain('&lt;br&gt;')
    expect(html).toContain('스크립트')
    expect(html).toContain('수정된 추천 스크립트')
    expect(html).toContain('고정자막')
    expect(html).toContain('수정된 고정자막')
    expect(html).not.toContain('수정 전 원본 스크립트')
    expect(html).not.toContain('오디오 스크립트')
    expect(html).not.toContain('자막 스크립트')
    expect(html).not.toContain('기획 및 산출 근거')
    expect(html).not.toContain('레퍼런스 매핑')
    expect(html).not.toContain('인라인으로도 삭제')
    expect(html).not.toContain('PDF에 따로 나오면 안 되는 자막')
    expect(html).not.toContain('삭제되어야 하는 자막 스크립트')
    expect(html).not.toContain('삭제되어야 하는 필수 멘트')
    expect(html).not.toContain('삭제되어야 하는 라벨 나레이션')
    expect(html).not.toContain('원래 자막 셀')
    expect(html).not.toContain('원본 표의 화면값')
    expect(html).not.toContain('원본 표의 카메라값')
    expect(html).not.toContain('원본 표의 감독값')
    expect(html).not.toContain('<th>자막</th>')
    expect(html).not.toContain('섹션 전체가 삭제되어야 합니다.')
  })

  it('adds camera column and fills narration from edited Step4 script when source table does not have them', () => {
    const viewModel: ShootingGuideViewModel = {
      scenes: [
        {
          sceneKey: '1-hook-0-3',
          sceneLabel: 'SCENE 1 : hook',
          durationLabel: '0.0s − 3.0s',
          description: '도입',
          visualGuideItems: [
            { label: '화면/피사체', lines: ['인물'] },
            { label: '카메라', lines: ['핸드헬드'] },
          ],
          audioScriptItems: [{ label: '스크립트', lines: ['대사'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [],
        },
      ],
    }
    const sourceMarkdown = [
      '# 원래 문서',
      '',
      '| 씬 | 화면/피사체 | AI 촬영감독 코멘트 |',
      '| --- | --- | --- |',
      '| SCENE 1 : hook | 인물 | 코멘트 |',
    ].join('\n')

    const html = buildShootingGuidePrintHtml(sourceMarkdown, viewModel)

    expect(html).toContain('<th>카메라</th>')
    expect(html).toContain('<th>나레이션</th>')
    expect(html).toContain('<td>핸드헬드</td>')
    expect(html).toContain('<td>대사</td>')
  })

  it('keeps edited scripts in each nested scene script section', () => {
    const viewModel: ShootingGuideViewModel = {
      scenes: [
        {
          sceneKey: '1-hook-0-3',
          sceneLabel: 'SCENE 1 : hook',
          durationLabel: '0.0s − 3.0s',
          description: '도입',
          visualGuideItems: [{ label: '카메라', lines: ['고정샷'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['씬1 수정 스크립트'] }],
          fixedOverlayItems: [{ label: '고정자막', lines: ['씬1 고정자막'] }],
          subtitleScriptItems: [],
          planningBasisItems: [],
        },
        {
          sceneKey: '2-proof-3-6',
          sceneLabel: 'SCENE 2 : proof',
          durationLabel: '3.0s − 6.0s',
          description: '증명',
          visualGuideItems: [{ label: '카메라', lines: ['줌인'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['씬2 수정 스크립트'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [],
        },
      ],
    }
    const sourceMarkdown = [
      '# 원래 문서',
      '',
      '## SCENE 1 : hook',
      '### 비주얼 촬영 가이드',
      '비주얼 가이드',
      '- 필수 노출:',
      '- 제품 로고를 1초 이상 보여줍니다.',
      '',
      '### 스크립트',
      '씬1 원본 스크립트',
      '',
      '### AI 촬영감독 코멘트',
      '씬1 감독 코멘트',
      '- AI 디렉팅:',
      '- 카메라를 정면으로 봅니다.',
      '',
      '---',
      '',
      '## SCENE 2 : proof',
      '### AI 촬영감독 코멘트',
      '씬2 감독 코멘트',
      '',
      '---',
      '',
      '### 스크립트',
      '씬2 원본 스크립트',
    ].join('\n')

    const html = buildShootingGuidePrintHtml(sourceMarkdown, viewModel)
    const scene1Index = html.indexOf('SCENE_1')
    const scene2Index = html.indexOf('SCENE_2')
    const script1Index = html.indexOf('씬1 수정 스크립트')
    const script2Index = html.indexOf('씬2 수정 스크립트')

    expect(scene1Index).toBeGreaterThanOrEqual(0)
    expect(scene2Index).toBeGreaterThan(scene1Index)
    expect(script1Index).toBeGreaterThan(scene1Index)
    expect(script1Index).toBeLessThan(scene2Index)
    expect(script2Index).toBeGreaterThan(scene2Index)
    expect(html.indexOf('비주얼 가이드')).toBeLessThan(html.indexOf('씬1 감독 코멘트'))
    expect(html.indexOf('씬1 감독 코멘트')).toBeLessThan(script1Index)
    expect(html).toContain('<li><strong>필수 노출:</strong> 제품 로고를 1초 이상 보여줍니다.</li>')
    expect(html).toContain('<li><strong>AI 디렉팅:</strong> 카메라를 정면으로 봅니다.</li>')
    expect(html).not.toContain('<li>필수 노출:</li>')
    expect(html).not.toContain('<li>AI 디렉팅:</li>')
    expect(html).toContain('scene-script-grid')
    expect(html).not.toMatch(/<hr>\s*<section class="scene-script-grid">/)
    expect(html).not.toMatch(/<hr>\s*<h3>스크립트<\/h3>/)
    expect(html).toContain('씬1 고정자막')
    expect(html).not.toContain('씬1 원본 스크립트')
    expect(html).not.toContain('씬2 원본 스크립트')
  })

  it('renders reference capture strip only when scene captures are present', () => {
    const viewModel: ShootingGuideViewModel = {
      scenes: [
        {
          sceneKey: '1-hook-0-3',
          sceneLabel: 'SCENE 1 : hook',
          durationLabel: '0.0s − 3.0s',
          description: '도입',
          visualGuideItems: [{ label: '화면/피사체', lines: ['인물'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['대사'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [],
          referenceCaptures: [
            {
              imageUrl: 'https://storage.test/scene-001-01.webp',
              timestampSec: 1.2,
              label: '00:01',
            },
          ],
        },
        {
          sceneKey: '2-proof-3-6',
          sceneLabel: 'SCENE 2 : proof',
          durationLabel: '3.0s − 6.0s',
          description: '증명',
          visualGuideItems: [{ label: '화면/피사체', lines: ['결과'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['설명'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [],
        },
      ],
    }

    const html = buildShootingGuidePrintHtml('# 촬영가이드', viewModel)

    expect(html).toContain('reference-capture-strip')
    expect(html).toContain('https://storage.test/scene-001-01.webp')
    expect(html).toContain('<h3>레퍼런스 캡쳐</h3>')
    expect(html.indexOf('https://storage.test/scene-001-01.webp')).toBeGreaterThan(html.indexOf('SCENE_1'))
    expect(html.indexOf('https://storage.test/scene-001-01.webp')).toBeLessThan(html.indexOf('SCENE_2'))
  })

  it('inserts reference captures under source scene headings that use Scene dot format', () => {
    const viewModel: ShootingGuideViewModel = {
      scenes: [
        {
          sceneKey: '1-hook-0-2',
          sceneLabel: 'SCENE 1 : hook',
          durationLabel: '0.0s − 2.0s',
          description: '도입',
          visualGuideItems: [{ label: '화면/피사체', lines: ['인물'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['대사'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [{ label: 'AI 디렉팅', lines: ['정면 응시'], withBullet: true }],
          referenceCaptures: [
            {
              imageUrl: 'https://storage.test/scene-dot-001.webp',
              timestampSec: 1,
              label: '00:01',
            },
          ],
        },
        {
          sceneKey: '2-proof-2-6',
          sceneLabel: 'SCENE 2 : proof_or_demo',
          durationLabel: '2.0s − 6.0s',
          description: '증명',
          visualGuideItems: [{ label: '화면/피사체', lines: ['결과'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['설명'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [],
        },
      ],
    }
    const sourceMarkdown = [
      '# 촬영가이드',
      '',
      '## Scene 1 · hook · 0.0s - 2.0s',
      '',
      '### AI 촬영감독 코멘트',
      '- AI 디렉팅: 정면 응시',
      '',
      '## Scene 2 · proof_or_demo · 2.0s - 6.0s',
      '',
      '### AI 촬영감독 코멘트',
      '- AI 디렉팅: 결과 설명',
    ].join('\n')

    const html = buildShootingGuidePrintHtml(sourceMarkdown, viewModel)

    const captureIndex = html.indexOf('https://storage.test/scene-dot-001.webp')
    expect(captureIndex).toBeGreaterThan(html.indexOf('SCENE_1'))
    expect(captureIndex).toBeLessThan(html.indexOf('SCENE_2'))
  })

  it('inserts the last scene captures before the next non-scene document section', () => {
    const viewModel: ShootingGuideViewModel = {
      scenes: [
        {
          sceneKey: '1-hook-0-2',
          sceneLabel: 'SCENE 1 : hook',
          durationLabel: '0.0s − 2.0s',
          description: '도입',
          visualGuideItems: [{ label: '화면/피사체', lines: ['인물'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['대사'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [],
        },
        {
          sceneKey: '2-proof-2-6',
          sceneLabel: 'SCENE 2 : proof_or_demo',
          durationLabel: '2.0s − 6.0s',
          description: '증명',
          visualGuideItems: [{ label: '화면/피사체', lines: ['결과'] }],
          audioScriptItems: [{ label: '스크립트', lines: ['설명'] }],
          fixedOverlayItems: [],
          subtitleScriptItems: [],
          planningBasisItems: [{ label: 'AI 디렉팅', lines: ['결과를 보여줍니다.'], withBullet: true }],
          referenceCaptures: [
            {
              imageUrl: 'https://storage.test/last-scene.webp',
              timestampSec: 4,
              label: '00:04',
            },
          ],
        },
      ],
    }
    const sourceMarkdown = [
      '# 촬영가이드',
      '',
      '## Scene 1 · hook · 0.0s - 2.0s',
      '내용',
      '',
      '## Scene 2 · proof_or_demo · 2.0s - 6.0s',
      '내용',
      '',
      '### AI 촬영감독 코멘트',
      '- AI 디렉팅: 결과를 보여줍니다.',
      '',
      '---',
      '',
      '# Shotlist',
      '',
      '| 타임라인 | 화면/피사체 | AI 촬영감독 코멘트 |',
      '| --- | --- | --- |',
      '| SCENE 2 | 결과 | 코멘트 |',
    ].join('\n')

    const html = buildShootingGuidePrintHtml(sourceMarkdown, viewModel)

    expect(html.indexOf('https://storage.test/last-scene.webp')).toBeGreaterThan(html.indexOf('SCENE_2'))
    const captureIndex = html.indexOf('https://storage.test/last-scene.webp')
    expect(captureIndex).toBeLessThan(html.indexOf('Shotlist'))
    expect(captureIndex).toBeLessThan(html.indexOf('<table>'))
    expect(html).not.toMatch(/<hr>\s*<section class="reference-capture-section">/)
    expect(html).not.toContain('.reference-capture-section {\n      break-inside: avoid;\n      margin: 24px 0 18px;\n      padding-top: 10px;\n      border-top: 1px solid #d8d8d8;')
  })
})
