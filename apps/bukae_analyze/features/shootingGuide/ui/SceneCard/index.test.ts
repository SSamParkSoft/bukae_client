// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ShootingSceneViewModel } from '@/features/shootingGuide/types/viewModel'
import { SceneCard } from './index'

afterEach(() => cleanup())

const captures = [
  {
    imageUrl: 'https://storage.test/scene-001-01.webp',
    timestampSec: 1,
    label: '00:01',
  },
  {
    imageUrl: 'https://storage.test/scene-001-02.webp',
    timestampSec: 2,
    label: '00:02',
  },
]

function createScene(referenceCaptures = captures): ShootingSceneViewModel {
  return {
    sceneKey: 'scene-1-hook-0-3',
    sceneLabel: 'SCENE 1 : hook',
    durationLabel: '0.0s − 3.0s',
    description: '결과 선공개',
    visualGuideItems: [{ label: '화면/피사체', lines: ['제품을 보여줍니다'] }],
    audioScriptItems: [{ label: '스크립트', lines: ['바로 보여드릴게요'] }],
    fixedOverlayItems: [],
    subtitleScriptItems: [],
    planningBasisItems: [],
    referenceCaptures,
  }
}

describe('SceneCard reference capture carousel', () => {
  it('renders a successful capture without changing its source URL', () => {
    render(createElement(SceneCard, { scene: createScene() }))

    const image = screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 1' })
    expect(image.getAttribute('src')).toBe(captures[0]?.imageUrl)
    expect(screen.queryByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' })).toBeNull()
  })

  it('shows an aspect-ratio-preserving fallback while keeping another capture navigable', () => {
    render(createElement(SceneCard, { scene: createScene() }))

    fireEvent.error(screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 1' }))

    const fallback = screen.getByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' })
    expect(fallback.className).toContain('aspect-[9/16]')
    expect(screen.getByRole('button', { name: '다음 레퍼런스 캡쳐' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '다음 레퍼런스 캡쳐' }))

    const nextImage = screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 2' })
    expect(nextImage.getAttribute('src')).toBe(captures[1]?.imageUrl)
    expect(screen.queryByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' })).toBeNull()
  })

  it('keeps the active capture and failure state when same URLs are cloned', () => {
    const view = render(createElement(SceneCard, { scene: createScene() }))

    fireEvent.click(screen.getByRole('button', { name: '다음 레퍼런스 캡쳐' }))
    fireEvent.error(screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 2' }))
    expect(screen.getByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' })).toBeTruthy()

    view.rerender(createElement(SceneCard, {
      scene: createScene(captures.map((capture) => ({ ...capture }))),
    }))

    expect(screen.getByText('00:02')).toBeTruthy()
    expect(screen.getByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' })).toBeTruthy()
  })

  it('resets the active capture and failure state when the URL list changes', () => {
    const view = render(createElement(SceneCard, { scene: createScene() }))

    fireEvent.click(screen.getByRole('button', { name: '다음 레퍼런스 캡쳐' }))
    fireEvent.error(screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 2' }))

    const changedCaptures = captures.map((capture) => ({ ...capture }))
    changedCaptures[1] = { ...changedCaptures[1]!, imageUrl: 'https://storage.test/scene-1b.webp' }
    view.rerender(createElement(SceneCard, { scene: createScene(changedCaptures) }))

    expect(screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 1' })).toBeTruthy()
    expect(screen.queryByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' })).toBeNull()
  })

  it('does not expose or infer a capture path in rendered attributes', () => {
    const legacyObjectPath = 'projects/project-1/generations/generation-1/reference-captures/scene-001-01.webp'
    render(createElement(SceneCard, {
      scene: createScene([{
        ...captures[0]!,
        imageUrl: 'https://storage.test/fresh-signed-url',
      }]),
    }))

    const image = screen.getByRole('img', { name: 'SCENE 1 : hook 레퍼런스 캡쳐 1' })
    expect(image.getAttribute('src')).not.toContain(legacyObjectPath)
    expect(document.body.innerHTML).not.toContain(legacyObjectPath)
  })

  it('hides the script editor for direct output mode', () => {
    render(createElement(SceneCard, {
      scene: createScene([]),
      onScriptChange: () => undefined,
      readOnly: true,
    }))

    expect(screen.queryByRole('button', { name: '스크립트 수정' })).toBeNull()
  })
})
