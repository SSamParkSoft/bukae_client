import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Bukae(부캐)',
    short_name: 'Bukae(부캐)',
    description: '좋은 레퍼런스를 모아, 다음 기획을 만드세요.',
    lang: 'ko-KR',
    start_url: '/',
    scope: '/',
    share_target: {
      action: '/',
      method: 'GET',
      params: {
        title: 'title',
        text: 'text',
        url: 'url',
      },
    },
    display: 'standalone',
    background_color: '#17171b',
    theme_color: '#17171b',
    icons: [
      { src: '/icons/icon-192.png?v=2', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
