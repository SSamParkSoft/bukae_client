import { describe, expect, it } from 'vitest'
import type { ReferenceTemplateSceneAdaptationDraft } from '@/lib/types/domain'
import {
  buildFixedOverlayDraft,
  buildFixedOverlayItems,
} from './ReferenceTemplateWorkspace'

function sceneDraft(
  sceneNumber: number,
  overlayText: string[],
  editableOverlayText: string[]
): ReferenceTemplateSceneAdaptationDraft {
  return {
    sceneNumber,
    role: 'hook',
    timeRange: '0.0s - 2.0s',
    sceneCore: 'core',
    referenceScript: 'reference',
    editableScript: 'editable',
    overlayText,
    editableOverlayText,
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
  }
}

describe('ReferenceTemplateWorkspace fixed overlay draft', () => {
  it('preserves blank edited overlay slots instead of shifting the next subtitle upward', () => {
    const draft = buildFixedOverlayDraft([
      sceneDraft(1, ['Following', '@reelda__'], ['', '@reelda__']),
      sceneDraft(2, ['Following', '@reelda__'], ['', '@reelda__']),
    ], null)

    expect(draft?.referenceOverlayText).toEqual(['Following', '@reelda__'])
    expect(draft?.editableOverlayText).toEqual(['', '@reelda__'])
    expect(buildFixedOverlayItems(draft!)).toEqual([
      {
        referenceText: 'Following',
        editableText: '',
        targetSceneNumbers: [1, 2],
      },
      {
        referenceText: '@reelda__',
        editableText: '@reelda__',
        targetSceneNumbers: [1, 2],
      },
    ])
  })

  it('preserves fully cleared overlay slots instead of restoring reference subtitles', () => {
    const draft = buildFixedOverlayDraft([
      sceneDraft(1, ['Following', '@reelda__'], ['', '']),
      sceneDraft(2, ['Following', '@reelda__'], ['', '']),
    ], null)

    expect(draft?.referenceOverlayText).toEqual(['Following', '@reelda__'])
    expect(draft?.editableOverlayText).toEqual(['', ''])
    expect(buildFixedOverlayItems(draft!)).toEqual([
      {
        referenceText: 'Following',
        editableText: '',
        targetSceneNumbers: [1, 2],
      },
      {
        referenceText: '@reelda__',
        editableText: '',
        targetSceneNumbers: [1, 2],
      },
    ])
  })
})
