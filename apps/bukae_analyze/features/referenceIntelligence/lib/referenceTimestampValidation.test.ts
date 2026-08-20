import { describe, expect, it } from 'vitest'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import { validateReferenceAnalysisTimestamps } from './referenceTimestampValidation'

const styleKeys = ['camera', 'composition', 'editing', 'caption', 'bgm', 'soundEffects', 'emotion'] as const

function createResult(): ReferenceAnalysisResult {
  return {
    schemaVersion: 'reference_analysis.v2',
    videoSummary: {
      content: 'content',
      flow: 'flow',
      threeLineSummary: ['one', 'two', 'three'],
    },
    transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 10, text: 'spoken' }],
    scenes: [],
    frameworkStages: [{
      id: 'stage-1',
      name: 'Hook',
      startSec: 0,
      endSec: 10,
      role: 'HOOK',
      contentSummary: 'summary',
      sceneIds: [],
      transcriptSegmentIds: ['segment-1'],
      style: {
        camera: [],
        composition: [],
        editing: [],
        caption: [],
        bgm: [],
        soundEffects: [],
        emotion: [],
      },
    }],
    overallStyle: {
      summary: 'summary',
      visualTone: 'tone',
      editingRhythm: 'rhythm',
      captionStrategy: 'caption',
      soundStrategy: 'sound',
      emotionalArc: 'arc',
    },
    exportPrompt: 'prompt',
  }
}

describe('reference timestamp validation', () => {
  it('accepts exact-boundary ranges and traverses all seven style categories', () => {
    const result = createResult()
    const stage = result.frameworkStages[0]!
    for (const [index, key] of styleKeys.entries()) {
      stage.style[key] = [{
        startSec: 0,
        endSec: 10,
        role: 'style',
        intensity: 'medium',
        choice: `choice-${index}`,
        effect: `effect-${index}`,
        pattern: `pattern-${index}`,
        sceneIds: ['scene-1'],
      }]
    }

    expect(validateReferenceAnalysisTimestamps(result, 10)).toEqual({ ok: true })
  })

  it('rejects a range that exceeds duration by 0.001 without repairing it', () => {
    const result = createResult()
    result.frameworkStages[0]!.endSec = 10.001

    expect(validateReferenceAnalysisTimestamps(result, 10)).toMatchObject({
      ok: false,
      code: 'TIMESTAMP_OUT_OF_RANGE',
    })
  })

  it('rejects an invalid range in each style category', () => {
    for (const key of styleKeys) {
      const result = createResult()
      result.frameworkStages[0]!.style[key] = [{
        startSec: 10.001,
        endSec: 10.002,
        role: 'style',
        intensity: 'medium',
        choice: 'invalid choice',
        effect: 'invalid effect',
        pattern: 'invalid pattern',
        sceneIds: ['scene-1'],
      }]

      expect(validateReferenceAnalysisTimestamps(result, 10)).toMatchObject({
        ok: false,
        code: 'TIMESTAMP_OUT_OF_RANGE',
      })
    }
  })

  it('rejects an unresolved transcript reference and missing duration', () => {
    const missingReference = createResult()
    missingReference.frameworkStages[0]!.transcriptSegmentIds = ['missing']
    expect(validateReferenceAnalysisTimestamps(missingReference, 10)).toMatchObject({
      ok: false,
      code: 'TRANSCRIPT_REFERENCE_INVALID',
    })

    expect(validateReferenceAnalysisTimestamps(createResult(), null)).toMatchObject({
      ok: false,
      code: 'DURATION_INVALID',
    })
  })
})
