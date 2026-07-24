const FALLBACK_MESSAGE = '결제 처리에 실패했어요. 잠시 후 다시 시도해 주세요.'
const CANCELED_CODES = new Set(['USER_CANCEL', 'PAY_PROCESS_CANCELED'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readString(value: unknown, key: string): string | null {
  if (!isRecord(value)) return null

  try {
    const field = value[key]
    return typeof field === 'string' && field.trim() ? field.trim() : null
  } catch {
    return null
  }
}

export function formatTossCheckoutError(error: unknown): string {
  const code = readString(error, 'code')

  if (code && CANCELED_CODES.has(code)) return '결제를 취소했어요. 원하시면 다시 시도해 주세요.'
  return FALLBACK_MESSAGE
}
