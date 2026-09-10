export const KAKAO_SHARE_ORIGIN = 'https://bukae.co.kr'
const KAKAO_SHARE_IMAGE_STORAGE_KEY = 'bukae_analyze:kakao-share-image-url'

interface KakaoSdk {
  init: (key: string) => void
  isInitialized: () => boolean
  Share?: {
    sendDefault: (template: {
      objectType: 'feed'
      content: {
        title: string
        description: string
        imageUrl: string
        imageWidth?: number
        imageHeight?: number
        link: {
          mobileWebUrl: string
          webUrl: string
        }
      }
      buttons: Array<{
        title: string
        link: {
          mobileWebUrl: string
          webUrl: string
        }
      }>
    }) => void
    scrapImage?: (options: { imageUrl: string }) => Promise<{
      infos?: {
        original?: {
          url?: string
        }
      }
    }>
  }
}

declare global {
  interface Window {
    Kakao?: KakaoSdk
  }
}

function initializeKakaoSdk(): KakaoSdk | null {
  const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JAVASCRIPT_KEY
  const kakao = window.Kakao

  if (!kakaoKey || !kakao) return null

  if (!kakao.isInitialized()) {
    kakao.init(kakaoKey)
  }

  return kakao
}

async function waitForKakaoSdk(): Promise<KakaoSdk | null> {
  const startedAt = Date.now()

  while (Date.now() - startedAt < 2000) {
    const kakao = initializeKakaoSdk()
    if (kakao?.Share) return kakao
    await new Promise((resolve) => window.setTimeout(resolve, 100))
  }

  return initializeKakaoSdk()
}

async function getKakaoShareImageUrl(kakao: KakaoSdk, imageUrl: string): Promise<string> {
  const cacheKey = `${KAKAO_SHARE_IMAGE_STORAGE_KEY}:${imageUrl}`

  try {
    const cachedImageUrl = window.sessionStorage.getItem(cacheKey)
    if (cachedImageUrl) return cachedImageUrl
  } catch {
    // Ignore storage failures and share the direct image URL.
  }

  if (!kakao.Share?.scrapImage) return imageUrl

  try {
    const response = await kakao.Share.scrapImage({ imageUrl })
    const kakaoImageUrl = response.infos?.original?.url
    if (!kakaoImageUrl) return imageUrl

    try {
      window.sessionStorage.setItem(cacheKey, kakaoImageUrl)
    } catch {
      // Ignore storage failures. The scraped image URL can still be used.
    }

    return kakaoImageUrl
  } catch {
    return imageUrl
  }
}

export async function shareWithKakao(url: string, options: {
  title?: string
  description?: string
  buttonTitle?: string
} = {}) {
  const kakao = await waitForKakaoSdk()

  if (!kakao?.Share) {
    throw new Error('Kakao JavaScript SDK is not ready')
  }

  const imageUrl = await getKakaoShareImageUrl(kakao, new URL('/bukae_shared_kakao.jpg', KAKAO_SHARE_ORIGIN).toString())

  kakao.Share.sendDefault({
    objectType: 'feed',
    content: {
      title: options.title ?? 'Bukae(부캐), AI 숏폼 영상 기획 서비스',
      description: options.description ?? '레퍼런스 영상 하나로 기획안부터 촬영 가이드까지 완성해보세요.',
      imageUrl,
      imageWidth: 1200,
      imageHeight: 1200,
      link: {
        mobileWebUrl: url,
        webUrl: url,
      },
    },
    buttons: [
      {
        title: options.buttonTitle ?? 'PC에서 시작하기',
        link: {
          mobileWebUrl: url,
          webUrl: url,
        },
      },
    ],
  })
}

