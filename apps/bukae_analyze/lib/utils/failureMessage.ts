function hasMeaningfulText(value: string | null | undefined): value is string {
  return Boolean(value?.trim())
}

const VIDEO_TOO_LONG_MESSAGE = '영상이 3분을 초과했습니다. 3분 이하 영상만 분석할 수 있습니다.'
const LEGACY_VIDEO_TOO_LONG_MESSAGE =
  '영상이 너무 깁니다. 1분 30초 이하 영상만 분석할 수 있습니다.'

export function isExpectedUserInputFailureMessage(
  message: string | null | undefined
): boolean {
  return Boolean(
    message?.includes(VIDEO_TOO_LONG_MESSAGE) ||
      message?.includes(LEGACY_VIDEO_TOO_LONG_MESSAGE)
  )
}

export function normalizeFailureMessage(
  message: string | null | undefined
): string | null {
  if (!hasMeaningfulText(message)) return null

  if (
    message.includes(VIDEO_TOO_LONG_MESSAGE) ||
    message.includes(LEGACY_VIDEO_TOO_LONG_MESSAGE)
  ) {
    return VIDEO_TOO_LONG_MESSAGE
  }

  if (
    message.includes('ActivityError') &&
    message.includes('Activity task failed')
  ) {
    return '분석 작업 중 일시적인 오류가 발생했습니다. 새 프로젝트로 다시 시작해주세요.'
  }

  return message
}
