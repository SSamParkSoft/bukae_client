'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { LAYOUT } from '@/lib/config/layout'
import { ShootingGuideDocumentDownloadButton } from '@/features/shootingGuide/ui/ShootingGuideDocumentDownloadButton'
import { useShootingGuideDocumentStore } from '@/store/useShootingGuideDocumentStore'

export function AnalyzeWorkflowNextStepSidebar() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const documentViewModel = useShootingGuideDocumentStore((state) => state.viewModel)

  if (pathname !== '/shooting-guide') return null

  return (
    <aside className="relative shrink-0" style={{ width: LAYOUT.SIDEBAR_WIDTH }}>
      <div
        className="absolute left-0 right-0 flex flex-col items-center gap-3"
        style={{ bottom: LAYOUT.NAV_BUTTON_BOTTOM }}
      >
        <ShootingGuideDocumentDownloadButton
          projectId={searchParams.get('projectId')}
          generationRequestId={searchParams.get('generationRequestId')}
          viewModel={documentViewModel}
          className="w-[clamp(160px,6.25vw+112px,232px)] h-[clamp(44px,1.39vw+33px,60px)]"
        />
      </div>
    </aside>
  )
}
