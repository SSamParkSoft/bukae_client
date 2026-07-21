'use client'

import Image from 'next/image'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import logo from '@/public/logo.svg'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { isGenerationCompleted } from '@/features/shootingGuide/lib/generationState'
import type { Generation } from '@/lib/types/domain'

const WORKFLOW_PATH_PREFIXES = [
  '/analysis',
  '/planning-setup',
  '/ai-planning',
  '/shooting-guide',
] as const

function isWorkflowPath(pathname: string): boolean {
  return WORKFLOW_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function shouldConfirmHomeNavigation({
  pathname,
  handoffId,
  projectId,
  mode,
  isGenerationReady,
}: {
  pathname: string
  handoffId: string | null
  projectId: string | null
  mode: string | null
  isGenerationReady: boolean
}): boolean {
  if (pathname === '/analysis' && handoffId) return true
  if (mode === 'history') return false
  if (pathname.startsWith('/shooting-guide') && isGenerationReady) return false

  return Boolean(projectId) && isWorkflowPath(pathname)
}

export function HomeNavigationGuardLink() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const handoffId = searchParams.get('handoff')
  const projectId = searchParams.get('projectId')
  const generationRequestId = searchParams.get('generationRequestId')
  const mode = searchParams.get('mode')
  const queryClient = useQueryClient()

  const isCurrentGenerationReady = () => {
    const cachedGeneration = queryClient.getQueryData<Generation>([
      'generation',
      projectId,
      generationRequestId,
    ]) ?? null

    return isGenerationCompleted(cachedGeneration)
  }

  const navigateHome = () => {
    setIsDialogOpen(false)
    router.push('/')
  }

  return (
    <>
      <button
        type="button"
        className="text-lg font-bold tracking-tight"
        aria-label="홈으로 이동"
        onClick={() => {
          if (shouldConfirmHomeNavigation({
            pathname,
            handoffId,
            projectId,
            mode,
            isGenerationReady: isCurrentGenerationReady(),
          })) {
            setIsDialogOpen(true)
            return
          }

          navigateHome()
        }}
      >
        <Image src={logo} alt="부캐 로고" />
      </button>

      {isDialogOpen ? (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-brand/70 px-5 py-8 backdrop-blur-[6px]">
            <section
              aria-modal="true"
              aria-labelledby="home-navigation-guard-title"
              role="dialog"
              className="w-full max-w-[460px] rounded-lg border border-white/10 bg-white/10 p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong"
            >
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 id="home-navigation-guard-title" className="font-24-md text-white">
                  홈으로 이동할까요?
                </h2>
              </div>
              <div className="space-y-3 font-16-rg text-white/75">
                <p>지금 나가면 진행 중인 프로젝트가 저장되지 않아요.</p>
                <p>정말 나가시겠어요?</p>
              </div>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setIsDialogOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-highlight px-4 font-14-sm text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
                >
                  계속 진행하기
                </button>
                <button
                  type="button"
                  onClick={navigateHome}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 font-14-sm text-white/75 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
                >
                  나가기
                </button>
              </div>
            </section>
          </div>
        </ModalPortal>
      ) : null}
    </>
  )
}
