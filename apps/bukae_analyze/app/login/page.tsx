import { redirect } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import { LoginWithGoogleButton } from './LoginWithGoogleButton'
import { TestAccountLoginForm } from './TestAccountLoginForm'
import { LoginPageTransition } from './LoginPageTransition'
import { HomeFooter } from '@/app/_components/HomeFooter'
import { getServerCurrentUser } from '@/lib/server/authSession'
import { noIndexMetadata } from '@/lib/seo'
import logo from '@/public/logo.svg'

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
          {/* 로고 + 태그라인 */}
          <div className="flex flex-col items-center gap-4">
            <Link href="/home" aria-label="홈으로 이동">
              <Image
                src={logo}
                alt="bukae"
                width={259}
                height={80}
                priority
                style={{ width: 'clamp(130px, 18vw, 259px)', height: 'auto' }}
              />
            </Link>
            <p className="font-20-rg text-white/80 tracking-[-0.04em] text-center">
              Plan Your Shorts
            </p>
          </div>

          {/* 버튼 + 약관 안내 */}
          <div className="flex flex-col items-center gap-8">
            <LoginWithGoogleButton href={LOGIN_HREF} />
            <TestAccountLoginForm />

            <p className="font-16-md text-white/80 tracking-[-0.04em] text-center">
              로그인 시 서비스 이용약관 및 개인정보 처리방침에 동의하게 됩니다.
            </p>
          </div>
        </div>
      </div>
      <HomeFooter />
    </LoginPageTransition>
  )
}
