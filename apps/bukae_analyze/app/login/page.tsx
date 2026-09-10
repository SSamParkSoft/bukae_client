import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { LoginWithGoogleButton } from './LoginWithGoogleButton'
import { TestAccountLoginForm } from './TestAccountLoginForm'
import { LoginPageTransition } from './LoginPageTransition'
import { HomeFooter } from '@/app/_components/HomeFooter'
import { AnalyzeHomeHeroCopy } from '@/app/_components/AnalyzeHomeHeroCopy'
import { getServerCurrentUser } from '@/lib/server/authSession'
import { noIndexMetadata } from '@/lib/seo'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? ''
const REDIRECT_URI = process.env.NEXT_PUBLIC_OAUTH_REDIRECT_URI ?? ''
const LOGIN_HREF = `${API_BASE_URL}/oauth2/authorization/google?redirect_uri=${encodeURIComponent(REDIRECT_URI)}`

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '로그인',
  description: 'Bukae 계정으로 로그인합니다.',
}

export default async function LoginPage() {
  const currentUser = await getServerCurrentUser()

  if (currentUser) {
    redirect('/')
  }

  return (
    <LoginPageTransition>
      <div className="flex min-h-dvh flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-[120px]">
          {/* 로고 */}
          <Link href="/home" aria-label="홈으로 이동" className="sm:[&_[data-home-logo]]:text-[72px]">
            <AnalyzeHomeHeroCopy />
          </Link>

          {/* 버튼 + 약관 안내 */}
          <div className="flex flex-col items-center gap-8">
            <LoginWithGoogleButton href={LOGIN_HREF} />
            <TestAccountLoginForm />

            <p className="px-5 text-[clamp(12px,3.2vw,14px)] font-medium leading-relaxed text-white/80 tracking-[-0.04em] text-center sm:px-0 sm:text-[16px]">
              로그인 시 서비스 이용약관 및 개인정보 처리방침에 동의하게 됩니다.
            </p>
          </div>
        </div>
      </div>
      <HomeFooter />
    </LoginPageTransition>
  )
}
