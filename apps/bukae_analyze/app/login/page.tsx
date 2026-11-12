import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { LoginWithGoogleButton } from './LoginWithGoogleButton'
// 테스트 계정 로그인 재활성화 시 아래 import와 JSX 주석을 함께 해제하세요.
// import { TestAccountLoginForm } from './TestAccountLoginForm'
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

export default async function LoginPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  // Only known notices become UI copy; OAuth/provider query text is untrusted.
  const notice = params?.notice === 'session-expired' ? '로그인이 만료되었어요. 다시 로그인해 주세요.' : params?.notice === 'auth-failed' ? '로그인을 완료하지 못했어요. 다시 로그인해 주세요.' : null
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
            {notice ? <p role="status" className="px-5 text-center text-sm text-white/70">{notice}</p> : null}
            <LoginWithGoogleButton href={LOGIN_HREF} />
            {/* 테스트 계정 로그인은 일시적으로 숨깁니다. 컴포넌트와 인증 로직은 재사용을 위해 유지합니다. */}
            {/* <TestAccountLoginForm /> */}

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
