'use client'

import { usePathname } from 'next/navigation'

export function MainBottomFade() {
  const pathname = usePathname()

  if (pathname === '/' || pathname === '/my-page' || pathname === '/projects') return null

  return (
    <div
      data-testid="main-bottom-fade"
      className="pointer-events-none absolute bottom-0 left-0 right-0 h-32 bg-linear-to-t from-brand to-transparent"
    />
  )
}
