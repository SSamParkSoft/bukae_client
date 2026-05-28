import type { ReferenceTemplateSlot } from '@/lib/types/domain'

function normalizePlaceholderToken(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const innerText = trimmed.replace(/^\[|\]$/g, '').trim()
  if (!innerText) return null

  return `[${innerText}]`
}

export function buildReferenceTemplatePlaceholderCandidates(
  slots: ReferenceTemplateSlot[]
): Set<string> {
  const candidates = new Set<string>()

  slots.forEach((slot) => {
    const values = [slot.label, slot.originalText]
    values.forEach((value) => {
      const token = normalizePlaceholderToken(value)
      if (token) candidates.add(token)
    })
  })

  return candidates
}

export function isReferenceTemplatePlaceholder(
  token: string,
  candidates: Set<string>
): boolean {
  return candidates.has(token)
}
