const MOBILE_USER_AGENT_PATTERN = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/i

export function isMobileUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false

  return MOBILE_USER_AGENT_PATTERN.test(userAgent)
}
