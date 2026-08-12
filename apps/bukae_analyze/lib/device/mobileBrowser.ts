const MOBILE_USER_AGENT_PATTERN = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/

export interface MobileBrowserEnvironment {
  userAgent: string
  innerWidth: number
  maxTouchPoints: number
  hasCoarsePointer: boolean
}

function getBrowserEnvironment(): MobileBrowserEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      innerWidth: Number.POSITIVE_INFINITY,
      maxTouchPoints: 0,
      hasCoarsePointer: false,
    }
  }

  return {
    userAgent: navigator.userAgent,
    innerWidth: window.innerWidth,
    maxTouchPoints: navigator.maxTouchPoints,
    hasCoarsePointer: typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px) and (pointer: coarse)').matches
      : false,
  }
}

export function isMobileBrowser(
  environment: Partial<MobileBrowserEnvironment> = {}
): boolean {
  const current = {
    ...getBrowserEnvironment(),
    ...environment,
  }

  const hasMobileUserAgent = MOBILE_USER_AGENT_PATTERN.test(current.userAgent.toLowerCase())
  const hasSmallTouchViewport = current.hasCoarsePointer
  const hasTouchOnlyViewport = current.maxTouchPoints > 1 && current.innerWidth < 820

  return hasMobileUserAgent || hasSmallTouchViewport || hasTouchOnlyViewport
}
