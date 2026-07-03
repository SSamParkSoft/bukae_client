import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
  patchStoredReferenceTemplateDraft,
  recordCustomSlotAddedToReferenceTemplateDraft,
  removeTextFromReferenceTemplateDraft,
  resetReferenceTemplateDraftEdits,
  subscribeReferenceTemplateDraftChanges,
  storeReferenceTemplatePreparation,
  undoLastReferenceTemplateDraftEdit,
  updateReferenceTemplateSceneEditableOverlayText,
  updateReferenceTemplateSceneEditableScript,
} from './referenceTemplateStorage'

class FakeLocalStorage {
  private readonly values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }

  key(index: number): string | null {
    return Array.from(this.values.keys())[index] ?? null
  }
}

class FakeWindow {
  readonly localStorage = new FakeLocalStorage()
  private readonly listeners = new Map<string, Set<(event: Event) => void>>()

  addEventListener(type: string, listener: (event: Event) => void): void {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  dispatchEvent(event: Event): boolean {
    this.listeners.get(event.type)?.forEach((listener) => {
      listener(event)
    })
    return true
  }
}

describe('referenceTemplateStorage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new FakeWindow())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stores selected mode and slot values per project', () => {
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
      slotValues: { slotA: '브랜드 톤' },
    })

    expect(getStoredReferenceTemplateDraft('project-a')?.selectedCreationMode).toBe('reference_template')
    expect(getStoredReferenceTemplateDraft('project-a')?.slotValues.slotA).toBe('브랜드 톤')
    expect(getStoredReferenceTemplateDraft('project-b')).toBeNull()
  })

  it('stores scene adaptation drafts and builds adapted scene payload', () => {
    storeReferenceTemplatePreparation('project-scene', {
      preparationId: 'prep-scene',
      status: 'completed',
      projectId: 'project-scene',
      benchmarkAnalysisId: null,
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [],
        slots: [],
        sourceMappings: [],
        generationContext: { version: 'reference_template.v1' },
        fixedOverlayNote: {
          cardRole: '반복 노출되는 제목형 고정자막을 한 번에 바꾸는 카드입니다.',
          editingGuidance: '새 영상 전체에 유지될 제목 문장으로 바꿉니다.',
          sourceSpecificElements: ['여자친구 삐졌을 때 대처법'],
        },
        sceneAdaptationDrafts: [{
          sceneNumber: 1,
          role: 'hook',
          timeRange: '00:00 - 00:05',
          sceneCore: '갈등 시작',
          referenceScript: '5만 2천원 나오셨습니다.',
          editableScript: '5만 2천원 나오셨습니다.',
          overlayText: ['여자친구 삐졌을 때 대처법'],
          editableOverlayText: ['여자친구 삐졌을 때 대처법'],
          note: {
            sceneRole: '갑질 시작',
            referenceDevice: '가격으로 갈등을 엽니다.',
            adaptationGuidance: '내 영상의 같은 기능 문장으로 바꿉니다.',
            sourceSpecificElements: ['5만 2천원'],
          },
          visualReference: {
            visualRole: '계산대 앞 대화',
            subjectFocus: '손님과 직원',
            shotComposition: '정면 투샷',
            cameraDistance: '미디엄샷',
            cameraMovement: '고정',
            keyAction: '가격을 듣고 따지는 행동',
            pacingNote: '짧게 끊어 긴장 유지',
            avoidCopyingSpecifics: ['순옥이'],
          },
        }],
      },
    })

    updateReferenceTemplateSceneEditableScript('project-scene', 1, '신발 수선비 5만원입니다.')
    updateReferenceTemplateSceneEditableOverlayText('project-scene', 1, ['신발가게 진상 대처법'])
    const payload = buildReferenceTemplateGenerationPayload(
      getStoredReferenceTemplateDraft('project-scene')
    )

    expect(payload?.displayFramework).toEqual([])
    expect(payload?.aiSlots).toEqual([])
    expect(payload?.replacementDirectives).toEqual([])
    expect(payload?.adaptedScenes?.[0]).toMatchObject({
      sceneNumber: 1,
      sceneCore: '갈등 시작',
      referenceScript: '5만 2천원 나오셨습니다.',
      finalScript: '신발 수선비 5만원입니다.',
      overlayText: ['신발가게 진상 대처법'],
    })
    expect(getStoredReferenceTemplateDraft('project-scene')?.result?.fixedOverlayNote).toEqual({
      cardRole: '반복 노출되는 제목형 고정자막을 한 번에 바꾸는 카드입니다.',
      editingGuidance: '새 영상 전체에 유지될 제목 문장으로 바꿉니다.',
      sourceSpecificElements: ['여자친구 삐졌을 때 대처법'],
    })
  })

  it('preserves blank fixed overlay edit slots across storage updates', () => {
    storeReferenceTemplatePreparation('project-overlay-delete', {
      preparationId: 'prep-overlay-delete',
      status: 'completed',
      projectId: 'project-overlay-delete',
      benchmarkAnalysisId: null,
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [],
        slots: [],
        sourceMappings: [],
        generationContext: null,
        sceneAdaptationDrafts: [{
          sceneNumber: 1,
          role: 'hook',
          timeRange: '00:00 - 00:05',
          sceneCore: '고정자막 테스트',
          referenceScript: '대사',
          editableScript: '대사',
          overlayText: ['a', 'b', 'c', 'd'],
          editableOverlayText: ['a', 'b', 'c', 'd'],
          note: {
            sceneRole: '',
            referenceDevice: '',
            adaptationGuidance: '',
            sourceSpecificElements: [],
          },
          visualReference: {
            visualRole: '',
            subjectFocus: '',
            shotComposition: '',
            cameraDistance: '',
            cameraMovement: '',
            keyAction: '',
            pacingNote: '',
            avoidCopyingSpecifics: [],
          },
        }],
      },
    })

    updateReferenceTemplateSceneEditableOverlayText('project-overlay-delete', 1, ['', 'b', 'c', 'd'])
    expect(
      getStoredReferenceTemplateDraft('project-overlay-delete')?.sceneAdaptationDrafts[0]?.editableOverlayText
    ).toEqual(['', 'b', 'c', 'd'])

    updateReferenceTemplateSceneEditableOverlayText('project-overlay-delete', 1, ['', '', 'c', 'd'])
    expect(
      getStoredReferenceTemplateDraft('project-overlay-delete')?.sceneAdaptationDrafts[0]?.editableOverlayText
    ).toEqual(['', '', 'c', 'd'])

    updateReferenceTemplateSceneEditableOverlayText('project-overlay-delete', 1, ['', '', '', ''])
    expect(
      getStoredReferenceTemplateDraft('project-overlay-delete')?.sceneAdaptationDrafts[0]?.editableOverlayText
    ).toEqual(['', '', '', ''])
  })

  it('returns a stable draft snapshot while stored raw data is unchanged', () => {
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
      slotValues: { slotA: '브랜드 톤' },
    })

    const firstSnapshot = getStoredReferenceTemplateDraft('project-a')
    const secondSnapshot = getStoredReferenceTemplateDraft('project-a')

    expect(secondSnapshot).toBe(firstSnapshot)

    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: { slotA: '다른 톤' },
    })

    const updatedSnapshot = getStoredReferenceTemplateDraft('project-a')

    expect(updatedSnapshot).not.toBe(firstSnapshot)
    expect(updatedSnapshot?.slotValues.slotA).toBe('다른 톤')
  })

  it('stores and restores the selected script source choice', () => {
    patchStoredReferenceTemplateDraft('project-script-source', {
      selectedCreationMode: 'reference_template',
      scriptSourceChoice: 'narration',
    })

    expect(getStoredReferenceTemplateDraft('project-script-source')?.scriptSourceChoice).toBe('narration')
  })

  it('restores snake case overlay fields from stored scene drafts', () => {
    window.localStorage.setItem('bukae_analyze:reference-template:project-snake-overlay', JSON.stringify({
      version: 1,
      projectId: 'project-snake-overlay',
      selectedCreationMode: 'reference_template',
      scriptSourceChoice: 'subtitle',
      preparationId: 'prep-snake',
      status: 'completed',
      result: null,
      originalDisplayFramework: [],
      sceneAdaptationDrafts: [{
        sceneNumber: 1,
        role: 'hook',
        timeRange: '00:00 - 00:02',
        sceneCore: '첫 반응 유도',
        referenceScript: '산뜻하고 올리브영 같아',
        editableScript: '산뜻하고 올리브영 같아',
        overlay_text: ['여자친구 삐졌을 때 대처법'],
        editable_overlay_text: ['여자친구 삐졌을 때 대처법'],
      }],
      aiSlots: [],
      customSlots: [],
      slotValues: {},
      editHistory: [],
      updatedAt: '2026-06-19T00:00:00.000Z',
    }))

    expect(getStoredReferenceTemplateDraft('project-snake-overlay')?.sceneAdaptationDrafts[0]).toMatchObject({
      overlayText: ['여자친구 삐졌을 때 대처법'],
      editableOverlayText: ['여자친구 삐졌을 때 대처법'],
    })
  })

  it('returns null script source choice for older stored drafts', () => {
    window.localStorage.setItem('bukae_analyze:reference-template:project-old-script-source', JSON.stringify({
      version: 1,
      projectId: 'project-old-script-source',
      selectedCreationMode: 'reference_template',
      preparationId: null,
      status: 'idle',
      result: null,
      originalDisplayFramework: [],
      aiSlots: [],
      customSlots: [],
      slotValues: {},
      editHistory: [],
      updatedAt: '2026-06-08T00:00:00.000Z',
    }))

    expect(getStoredReferenceTemplateDraft('project-old-script-source')?.scriptSourceChoice).toBeNull()
  })

  it('keeps legacy reference mood drafts parseable', () => {
    patchStoredReferenceTemplateDraft('project-reference-mood', {
      selectedCreationMode: 'reference_mood',
      scriptSourceChoice: null,
    })

    const draft = getStoredReferenceTemplateDraft('project-reference-mood')

    expect(draft?.selectedCreationMode).toBe('reference_mood')
    expect(draft?.scriptSourceChoice).toBeNull()
  })

  it('keeps custom slots and slot values after reload', () => {
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
      customSlots: [{
        slotId: 'custom-a',
        label: '사용자 지정',
        guide: '변경할 내용을 입력해주세요.',
        originalText: '다음 릴스에서 확인하세요',
        source: 'custom',
      }],
      slotValues: { 'custom-a': '다음 영상에서 공개합니다' },
    })

    const reloaded = getStoredReferenceTemplateDraft('project-a')

    expect(reloaded?.customSlots).toEqual([{
      slotId: 'custom-a',
      label: '[사용자 지정 1]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '다음 릴스에서 확인하세요',
      source: 'custom',
    }])
    expect(reloaded?.slotValues['custom-a']).toBe('다음 영상에서 공개합니다')
  })

  it('adds a custom slot from visible text after AI slot replacement', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{
          blockId: 'block-a',
          title: 'Hook',
          body: '오늘도 [핵심 미션] 시작합니다.',
          slotIds: ['slot-a'],
        }],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 미션',
          guide: '변경할 내용을 입력해주세요.',
          originalText: 'Ai가 골라준 주식으로 투자하기',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: { 'slot-a': 'AI로 주식하기' },
    })

    const updatedDraft = recordCustomSlotAddedToReferenceTemplateDraft('project-a', {
      slotId: 'custom-a',
      label: '[사용자 지정 1]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '오늘도 AI로 주식하기',
      source: 'custom',
    })

    expect(updatedDraft.result?.displayFramework).toEqual([{
      blockId: 'block-a',
      title: 'Hook',
      body: '오늘도 AI로 주식하기 시작합니다.',
    }])
    expect(updatedDraft.customSlots.at(-1)?.originalText).toBe('오늘도 AI로 주식하기')
  })

  it('deduplicates custom slots with the same original text after reload', () => {
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
      customSlots: [{
        slotId: 'custom-a',
        label: '[사용자 지정 1]',
        guide: '변경할 내용을 입력해주세요.',
        originalText: '마이너스',
        source: 'custom',
      }, {
        slotId: 'custom-b',
        label: '[사용자 지정 2]',
        guide: '변경할 내용을 입력해주세요.',
        originalText: '마이너스',
        source: 'custom',
      }],
    })

    expect(getStoredReferenceTemplateDraft('project-a')?.customSlots).toEqual([{
      slotId: 'custom-a',
      label: '[사용자 지정 1]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '마이너스',
      source: 'custom',
    }])
  })

  it('drops stale slot ids from a stored empty framework block after reload', () => {
    window.localStorage.setItem('bukae_analyze:reference-template:project-a', JSON.stringify({
      version: 1,
      projectId: 'project-a',
      selectedCreationMode: 'reference_template',
      preparationId: 'prep-a',
      status: 'completed',
      result: {
        displayFramework: [{
          blockId: 'block-a',
          title: 'Scene 1',
          body: '',
          slotIds: ['slot-a'],
        }],
        slots: [],
        sourceMappings: [],
        generationContext: null,
      },
      originalDisplayFramework: [],
      aiSlots: [{
        slotId: 'slot-a',
        label: '핵심 상황',
        guide: '변경할 내용을 입력해주세요.',
        originalText: '삭제된 원문',
        source: 'ai',
      }],
      customSlots: [],
      slotValues: {},
      editHistory: [],
      updatedAt: '',
    }))

    expect(getStoredReferenceTemplateDraft('project-a')?.result?.displayFramework).toEqual([{
      blockId: 'block-a',
      title: 'Scene 1',
      body: '',
    }])
  })

  it('notifies subscribers when draft changes', () => {
    const onStoreChange = vi.fn()
    const unsubscribe = subscribeReferenceTemplateDraftChanges(onStoreChange)

    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
    })

    expect(onStoreChange).toHaveBeenCalledTimes(1)

    unsubscribe()
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_mood',
    })

    expect(onStoreChange).toHaveBeenCalledTimes(1)
  })

  it('builds generation payload from completed preparation state', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '원문' }],
        slots: [{
          slotId: 'slot-a',
          label: '제품명',
          guide: '제품명을 입력해주세요.',
          originalText: '원문 제품',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: { source: 'preparation' },
      },
    })

    const payload = buildReferenceTemplateGenerationPayload(draft)

    expect(payload?.preparationId).toBe('prep-a')
    expect(payload?.aiSlots).toHaveLength(1)
    expect(payload?.generationContext).toEqual({ source: 'preparation' })
  })

  it('builds final script scenes from edited framework with slot values applied', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{
          blockId: 'reference_scene_1',
          title: 'hook',
          body: '오늘은 [핵심 미션] 1일차입니다. 삭제될 문장',
          transition: {
            type: 'cut',
            label: '바로 다음 장면으로 전환',
            evidence: '컷 전환',
            confidence: 1,
          },
        }],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 미션',
          guide: '변경할 내용을 입력해주세요.',
          originalText: 'Ai가 골라준 주식으로 투자하기',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    const editedDraft = buildReferenceTemplateGenerationPayload({
      ...draft,
      slotValues: { 'slot-a': 'AI로 주식하기' },
      editHistory: [{
        type: 'framework_text_removed',
        blockId: 'reference_scene_1',
        previousBody: '오늘은 [핵심 미션] 1일차입니다. 삭제될 문장',
        removedText: '삭제될 문장',
      }],
    })

    expect(editedDraft?.finalScriptScenes).toEqual([{
      sceneId: 'reference_scene_1',
      title: 'hook',
      script: '오늘은 AI로 주식하기 1일차입니다.',
      transition: {
        type: 'cut',
        label: '바로 다음 장면으로 전환',
        evidence: '컷 전환',
        confidence: 1,
      },
    }])
  })

  it('applies repeated placeholder labels by the current block slot order', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          {
            blockId: 'reference_scene_1',
            title: 'proof_or_demo',
            body: '첫 번째는 [제품명]. [핵심 상황]까지 확인하세요.',
            slotIds: ['slot-product-a', 'slot-benefit-a'],
          },
          {
            blockId: 'reference_scene_2',
            title: 'proof_or_demo',
            body: '두 번째는 [제품명]. 지금부터 딱 [핵심 상황] 안에 [핵심 상황].',
            slotIds: ['slot-product-b', 'slot-benefit-b', 'slot-deadline'],
          },
        ],
        slots: [
          {
            slotId: 'slot-product-a',
            label: '제품명',
            guide: '첫 번째 제품명',
            originalText: '재킷',
            source: 'ai',
          },
          {
            slotId: 'slot-benefit-a',
            label: '핵심 상황',
            guide: '첫 번째 혜택',
            originalText: '특가',
            source: 'ai',
          },
          {
            slotId: 'slot-product-b',
            label: '제품명',
            guide: '두 번째 제품명',
            originalText: '팬츠',
            source: 'ai',
          },
          {
            slotId: 'slot-benefit-b',
            label: '핵심 상황',
            guide: '두 번째 혜택',
            originalText: '맛집',
            source: 'ai',
          },
          {
            slotId: 'slot-deadline',
            label: '핵심 상황',
            guide: '구매 기한',
            originalText: '3일',
            source: 'ai',
          },
        ],
        sourceMappings: [],
        generationContext: null,
      },
    })

    const payload = buildReferenceTemplateGenerationPayload({
      ...draft,
      slotValues: {
        'slot-product-a': '가방',
        'slot-benefit-a': '예약 혜택',
        'slot-product-b': '반지',
        'slot-benefit-b': '선물 맛집',
      },
    })

    expect(payload?.finalScriptScenes).toEqual([
      {
        sceneId: 'reference_scene_1',
        title: 'proof_or_demo',
        script: '첫 번째는 가방. 예약 혜택까지 확인하세요.',
      },
      {
        sceneId: 'reference_scene_2',
        title: 'proof_or_demo',
        script: '두 번째는 반지. 지금부터 딱 선물 맛집 안에 3일.',
      },
    ])
  })

  it('builds replacement directives for visual guide and director comments', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{
          blockId: 'reference_scene_1',
          title: 'hook',
          body: '[핵심 인물]이 옷을 고르는 장면',
          slotIds: ['slot-a'],
        }],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 인물',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '남친',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    const payload = buildReferenceTemplateGenerationPayload({
      ...draft,
      slotValues: { 'slot-a': '직원분' },
    })

    expect(payload?.replacementDirectives).toEqual([{
      slotId: 'slot-a',
      label: '핵심 인물',
      originalText: '남친',
      replacementText: '직원분',
      source: 'ai',
      applyTo: ['script', 'visualGuide', 'directorComment'],
    }])
  })

  it('removes selected framework text before building generation payload', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!! 2가지만 알면 손해 안 봅니다.' },
          { blockId: 'block-b', title: 'Proof', body: '최종 할인 품목은 본문에 다 적어놨어요.' },
        ],
        slots: [],
        sourceMappings: [],
        generationContext: {
          source: 'preparation',
          sceneOutline: [{
            sceneId: 'block-a',
            subtitle: '오늘부터 시작!! 2가지만 알면 손해 안 봅니다.',
            spokenTranscript: '오늘부터 시작!! 2가지만 알면 손해 안 봅니다.',
          }],
        },
      },
    })

    const updatedDraft = removeTextFromReferenceTemplateDraft('project-a', '2가지만 알면 손해 안 봅니다.')
    const payload = buildReferenceTemplateGenerationPayload(updatedDraft)

    expect(payload?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!!' },
      { blockId: 'block-b', title: 'Proof', body: '최종 할인 품목은 본문에 다 적어놨어요.' },
    ])
    expect(payload?.finalScriptScenes).toEqual([
      { sceneId: 'block-a', title: 'Hook', script: '오늘부터 시작!!' },
      { sceneId: 'block-b', title: 'Proof', script: '최종 할인 품목은 본문에 다 적어놨어요.' },
    ])
    expect(payload?.generationContext?.sceneOutline).toEqual([{
      sceneId: 'block-a',
      subtitle: '오늘부터 시작!!',
      spokenTranscript: '오늘부터 시작!!',
    }])
  })

  it('removes selected visible slot value text from framework', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          {
            blockId: 'block-a',
            title: 'Hook',
            body: '오늘은 [핵심 미션] 1일차입니다.',
            slotIds: ['slot-a'],
          },
        ],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 미션',
          guide: '변경할 내용을 입력해주세요.',
          originalText: 'Ai가 골라준 주식으로 투자하기',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: { 'slot-a': 'AI로 주식하기' },
    })

    const updatedDraft = removeTextFromReferenceTemplateDraft('project-a', 'AI로 주식하기')
    const payload = buildReferenceTemplateGenerationPayload(updatedDraft)

    expect(payload?.displayFramework).toEqual([
      {
        blockId: 'block-a',
        title: 'Hook',
        body: '오늘은 1일차입니다.',
      },
    ])
    expect(payload?.finalScriptScenes).toEqual([
      {
        sceneId: 'block-a',
        title: 'Hook',
        script: '오늘은 1일차입니다.',
      },
    ])
  })

  it('keeps untouched slot placeholders when removing a sentence that contains visible slot values', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{
          blockId: 'block-a',
          title: 'problem_setup',
          body: '나도 안 먹을래. 어? [핵심 소재] 먹을까? 그래, [핵심 소재] 먹을 거야? 아니. 나도 안 먹어. 이거 맛있어 [핵심 소재]. 그거 먹자. [핵심 소재] 먹을꺼야?',
          slotIds: ['slot-a'],
        }],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 소재',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '오빠',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: { 'slot-a': '너' },
    })

    const updatedDraft = removeTextFromReferenceTemplateDraft(
      'project-a',
      '이거 맛있어 너. 그거 먹자. 너 먹을꺼야?'
    )
    const updatedBlock = updatedDraft?.result?.displayFramework[0]
    const payload = buildReferenceTemplateGenerationPayload(updatedDraft)

    expect(updatedBlock).toEqual({
      blockId: 'block-a',
      title: 'problem_setup',
      body: '나도 안 먹을래. 어? [핵심 소재] 먹을까? 그래, [핵심 소재] 먹을 거야? 아니. 나도 안 먹어.',
      slotIds: ['slot-a'],
    })
    expect(payload?.finalScriptScenes).toEqual([{
      sceneId: 'block-a',
      title: 'problem_setup',
      script: '나도 안 먹을래. 어? 너 먹을까? 그래, 너 먹을 거야? 아니. 나도 안 먹어.',
    }])
  })

  it('keeps a scene with empty script when full script removal is confirmed', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!!', slotIds: ['slot-a'] },
        ],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 상황',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '오늘부터 시작!!',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: {
          sceneOutline: [{
            sceneId: 'block-a',
            subtitle: '오늘부터 시작!!',
            spokenTranscript: '오늘부터 시작!!',
          }],
        },
      },
    })

    const updatedDraft = removeTextFromReferenceTemplateDraft('project-a', '오늘부터 시작!!')
    const payload = buildReferenceTemplateGenerationPayload(updatedDraft)

    expect(payload?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Hook', body: '' },
    ])
    expect(payload?.generationContext?.sceneOutline).toEqual([{
      sceneId: 'block-a',
      subtitle: '',
      spokenTranscript: '',
    }])
  })

  it('reapplies removed text history before building generation payload', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          { blockId: 'block-a', title: 'Scene 10', body: '. 내일이 굉장히 두렵네요' },
        ],
        slots: [],
        sourceMappings: [],
        generationContext: {
          sceneOutline: [{
            sceneId: 'block-a',
            subtitle: '. 내일이 굉장히 두렵네요',
            spokenTranscript: '. 내일이 굉장히 두렵네요',
          }],
        },
      },
    })
    const payload = buildReferenceTemplateGenerationPayload({
      ...draft,
      editHistory: [{
        type: 'framework_text_removed',
        blockId: 'block-a',
        previousBody: '. 내일이 굉장히 두렵네요',
        removedText: '내일이 굉장히 두렵네요',
      }],
    })

    expect(payload?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Scene 10', body: '' },
    ])
    expect(payload?.generationContext?.sceneOutline).toEqual([{
      sceneId: 'block-a',
      subtitle: '',
      spokenTranscript: '',
    }])
  })

  it('does not reapply removed text history to an already edited duplicate script', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          { blockId: 'block-a', title: 'Scene 10', body: '내일이 굉장히 두렵네요. 내일이 굉장히 두렵네요' },
        ],
        slots: [],
        sourceMappings: [],
        generationContext: {
          sceneOutline: [{
            sceneId: 'block-a',
            subtitle: '내일이 굉장히 두렵네요. 내일이 굉장히 두렵네요',
            spokenTranscript: '내일이 굉장히 두렵네요. 내일이 굉장히 두렵네요',
          }],
        },
      },
    })
    const payload = buildReferenceTemplateGenerationPayload({
      ...draft,
      result: draft.result
        ? {
          ...draft.result,
          displayFramework: [
            { blockId: 'block-a', title: 'Scene 10', body: '내일이 굉장히 두렵네요.' },
          ],
        }
        : draft.result,
      editHistory: [{
        type: 'framework_text_removed',
        blockId: 'block-a',
        previousBody: '내일이 굉장히 두렵네요. 내일이 굉장히 두렵네요',
        removedText: '내일이 굉장히 두렵네요',
      }],
    })

    expect(payload?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Scene 10', body: '내일이 굉장히 두렵네요.' },
    ])
    expect(payload?.finalScriptScenes).toEqual([{
      sceneId: 'block-a',
      title: 'Scene 10',
      script: '내일이 굉장히 두렵네요.',
    }])
    expect(payload?.generationContext?.sceneOutline).toEqual([{
      sceneId: 'block-a',
      subtitle: '내일이 굉장히 두렵네요.',
      spokenTranscript: '내일이 굉장히 두렵네요.',
    }])
  })

  it('removes selected text that includes numbered visible slot labels', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{
          blockId: 'block-a',
          title: 'proof_or_demo',
          body: '오빠가 아무미 줄 좋아서 사실, [핵심 소재] 가사씩 데이트 하기 전에 항상. [핵심 소재] 이 핵심이거든요. 제가 뭐 입을지 물어보고 만남.',
          slotIds: ['slot-a', 'slot-b'],
        }],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 소재',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '무드',
          source: 'ai',
        }, {
          slotId: 'slot-b',
          label: '핵심 소재',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '룩',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: {
          sceneOutline: [{
            sceneId: 'block-a',
            subtitle: '오빠가 아무미 줄 좋아서 사실, [핵심 소재] 가사씩 데이트 하기 전에 항상. [핵심 소재] 이 핵심이거든요. 제가 뭐 입을지 물어보고 만남.',
            spokenTranscript: '오빠가 아무미 줄 좋아서 사실, [핵심 소재] 가사씩 데이트 하기 전에 항상. [핵심 소재] 이 핵심이거든요. 제가 뭐 입을지 물어보고 만남.',
          }],
        },
      },
    })

    const updatedDraft = removeTextFromReferenceTemplateDraft(
      'project-a',
      '[핵심 소재 1] 가사씩 데이트 하기 전에 항상. [핵심 소재 2] 이 핵심이거든요.'
    )
    const payload = buildReferenceTemplateGenerationPayload(updatedDraft)

    expect(payload?.displayFramework).toEqual([{
      blockId: 'block-a',
      title: 'proof_or_demo',
      body: '오빠가 아무미 줄 좋아서 사실, 제가 뭐 입을지 물어보고 만남.',
    }])
    expect(payload?.finalScriptScenes).toEqual([{
      sceneId: 'block-a',
      title: 'proof_or_demo',
      script: '오빠가 아무미 줄 좋아서 사실, 제가 뭐 입을지 물어보고 만남.',
    }])
  })

  it('removes the scene block when full script removal should remove the scene', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!!' },
          { blockId: 'block-b', title: 'Proof', body: '근거를 보여줍니다.' },
        ],
        slots: [],
        sourceMappings: [],
        generationContext: {
          sceneOutline: [
            {
              sceneId: 'block-a',
              subtitle: '오늘부터 시작!!',
              spokenTranscript: '오늘부터 시작!!',
            },
            {
              sceneId: 'block-b',
              subtitle: '근거를 보여줍니다.',
              spokenTranscript: '근거를 보여줍니다.',
            },
          ],
        },
      },
    })

    const updatedDraft = removeTextFromReferenceTemplateDraft('project-a', '오늘부터 시작!!', {
      removeEmptyBlock: true,
    })
    const payload = buildReferenceTemplateGenerationPayload(updatedDraft)

    expect(payload?.displayFramework).toEqual([
      { blockId: 'block-b', title: 'Proof', body: '근거를 보여줍니다.' },
    ])
    expect(payload?.generationContext?.sceneOutline).toEqual([{
      sceneId: 'block-b',
      subtitle: '근거를 보여줍니다.',
      spokenTranscript: '근거를 보여줍니다.',
    }])
  })

  it('undoes the latest custom slot addition', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!!' }],
        slots: [],
        sourceMappings: [],
        generationContext: null,
      },
    })
    recordCustomSlotAddedToReferenceTemplateDraft('project-a', {
      slotId: 'custom-a',
      label: '[사용자 지정 1]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '오늘부터 시작!!',
      source: 'custom',
    })
    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: { 'custom-a': '지금부터 시작!!' },
    })

    const updatedDraft = undoLastReferenceTemplateDraftEdit('project-a')

    expect(updatedDraft?.customSlots).toEqual([])
    expect(updatedDraft?.slotValues).toEqual({})
    expect(updatedDraft?.editHistory).toEqual([])
  })

  it('undoes the latest framework text removal', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!! 2가지만 알면 됩니다.' }],
        slots: [],
        sourceMappings: [],
        generationContext: null,
      },
    })
    removeTextFromReferenceTemplateDraft('project-a', '2가지만 알면 됩니다.')

    const updatedDraft = undoLastReferenceTemplateDraftEdit('project-a')

    expect(updatedDraft?.result?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!! 2가지만 알면 됩니다.' },
    ])
    expect(updatedDraft?.editHistory).toEqual([])
  })

  it('restores slot metadata when undoing a visible slot value sentence removal', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{
          blockId: 'block-a',
          title: 'problem_setup',
          body: '나도 안 먹을래. 어? [핵심 소재] 먹을까? 이거 맛있어 [핵심 소재].',
          slotIds: ['slot-a'],
        }],
        slots: [{
          slotId: 'slot-a',
          label: '핵심 소재',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '오빠',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: { 'slot-a': '너' },
    })
    removeTextFromReferenceTemplateDraft('project-a', '이거 맛있어 너.')

    const updatedDraft = undoLastReferenceTemplateDraftEdit('project-a')

    expect(updatedDraft?.result?.displayFramework).toEqual([{
      blockId: 'block-a',
      title: 'problem_setup',
      body: '나도 안 먹을래. 어? [핵심 소재] 먹을까? 이거 맛있어 [핵심 소재].',
      slotIds: ['slot-a'],
    }])
    expect(updatedDraft?.editHistory).toEqual([])
  })

  it('undoes the latest framework block removal', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [
          { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!!' },
          { blockId: 'block-b', title: 'Proof', body: '근거를 보여줍니다.' },
        ],
        slots: [],
        sourceMappings: [],
        generationContext: null,
      },
    })
    removeTextFromReferenceTemplateDraft('project-a', '오늘부터 시작!!', {
      removeEmptyBlock: true,
    })

    const updatedDraft = undoLastReferenceTemplateDraftEdit('project-a')

    expect(updatedDraft?.result?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!!' },
      { blockId: 'block-b', title: 'Proof', body: '근거를 보여줍니다.' },
    ])
    expect(updatedDraft?.editHistory).toEqual([])
  })

  it('resets user edits to the server-provided framework', () => {
    storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!! 2가지만 알면 됩니다.' }],
        slots: [{
          slotId: 'slot-a',
          label: '[핵심 상황]',
          guide: '핵심 상황을 입력해주세요.',
          originalText: '2가지만',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: null,
      },
    })
    removeTextFromReferenceTemplateDraft('project-a', '2가지만 알면 됩니다.')
    recordCustomSlotAddedToReferenceTemplateDraft('project-a', {
      slotId: 'custom-a',
      label: '[사용자 지정 1]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '오늘부터 시작!!',
      source: 'custom',
    })
    patchStoredReferenceTemplateDraft('project-a', {
      slotValues: {
        'slot-a': '새 핵심 상황',
        'custom-a': '지금부터 시작!!',
      },
    })

    const updatedDraft = resetReferenceTemplateDraftEdits('project-a')

    expect(updatedDraft?.result?.displayFramework).toEqual([
      { blockId: 'block-a', title: 'Hook', body: '오늘부터 시작!! 2가지만 알면 됩니다.' },
    ])
    expect(updatedDraft?.customSlots).toEqual([])
    expect(updatedDraft?.slotValues).toEqual({ 'slot-a': '새 핵심 상황' })
    expect(updatedDraft?.editHistory).toEqual([])
  })
})
