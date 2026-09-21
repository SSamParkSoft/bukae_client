import type { CurrentUser } from '@/lib/services/auth'
import { Header } from './Header'
import {
  AnalyzeWorkflowNextStepSidebar,
  AnalyzeWorkflowProgressSidebar,
} from '@/features/analyzeWorkflow'
import { MainBottomFade } from './MainBottomFade'
import { HomeAudience } from '@/app/_components/HomeAudience'
import { LandingPage } from '@/app/_components/landing/LandingPage'

export function AppShell({
  children,
  isAuthenticated = false,
  initialUser = null,
}: {
  children: React.ReactNode
  isAuthenticated?: boolean
  initialUser?: CurrentUser | null
}) {
  return (
    <HomeAudience
      initialUser={initialUser}
      landing={
        <main data-landing-scroll className="h-dvh overflow-y-auto overflow-x-hidden">
          <LandingPage />
        </main>
      }
    >
      <div className="h-dvh overflow-hidden flex flex-col text-foreground">
        <Header isAuthenticated={isAuthenticated} initialUser={initialUser} />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <AnalyzeWorkflowProgressSidebar />
          <div data-page-state-viewport className="relative flex-1 min-w-0 min-h-0">
            <main className="flex h-full flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain scrollbar-hide">
              {children}
            </main>
            <MainBottomFade />
          </div>
          <AnalyzeWorkflowNextStepSidebar />
        </div>
      </div>
    </HomeAudience>
  )
}
