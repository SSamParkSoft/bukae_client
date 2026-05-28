import { describe, expect, it } from 'vitest'
import { mapGenerationStartToDto } from './generationMapper'

describe('mapGenerationStartToDto', () => {
  it('preserves reference template generation payload when present', () => {
    const dto = mapGenerationStartToDto({
      briefVersionId: 'brief-a',
      generationMode: 'single',
      variantCount: 1,
      selectedCreationMode: 'reference_template',
      referenceTemplate: {
        preparationId: 'prep-a',
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '원문' }],
        aiSlots: [],
        customSlots: [{
          slotId: 'custom-a',
          label: '사용자 지정',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '원문',
          source: 'custom',
        }],
        slotValues: { 'custom-a': '새 문장' },
        generationContext: { source: 'template' },
      },
    })

    expect(dto.selectedCreationMode).toBe('reference_template')
    expect(dto.referenceTemplatePreparationId).toBe('prep-a')
    expect(dto.referenceTemplatePayload?.slotValues).toEqual({ 'custom-a': '새 문장' })
    expect(dto.referenceTemplatePayload?.slots).toEqual([
      {
        slotId: 'custom-a',
        label: '사용자 지정',
        guide: '변경할 내용을 입력해주세요.',
        originalText: '원문',
        source: 'custom',
      },
    ])
  })
})
