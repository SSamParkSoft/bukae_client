import './globals.css'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'Bukae Operations',
  description: 'Internal operations dashboard for Bukae',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
