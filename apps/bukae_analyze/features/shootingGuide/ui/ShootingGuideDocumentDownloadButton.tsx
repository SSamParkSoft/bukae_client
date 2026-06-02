'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { buildShootingGuidePrintHtml } from '@/features/shootingGuide/lib/shootingGuidePrintDocument'
import { getGenerationArtifactContent } from '@/lib/services/generationArtifacts'
import type { ShootingGuideViewModel } from '@/features/shootingGuide/types/viewModel'

export function ShootingGuideDocumentDownloadButton({
  projectId,
  generationRequestId,
  viewModel,
  className = '',
}: {
  projectId: string | null
  generationRequestId: string | null
  viewModel: ShootingGuideViewModel | null
  className?: string
}) {
  const [isDownloadingDocument, setIsDownloadingDocument] = useState(false)
  const canDownloadDocument = Boolean(projectId && generationRequestId && viewModel?.scenes.length)

  const handleDownloadDocument = async () => {
    if (!projectId || !generationRequestId || !viewModel || typeof window === 'undefined') {
      return
    }

    setIsDownloadingDocument(true)
    try {
      const artifact = await getGenerationArtifactContent(projectId, generationRequestId, 'SCRIPT_MD')
      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        window.alert('팝업이 차단되어 PDF 문서를 열 수 없습니다.')
        return
      }
      printWindow.document.open()
      printWindow.document.write(buildShootingGuidePrintHtml(artifact.text, viewModel))
      printWindow.document.close()
      printWindow.focus()
    } catch {
      window.alert('PDF 문서를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.')
    } finally {
      setIsDownloadingDocument(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownloadDocument}
      disabled={!canDownloadDocument || isDownloadingDocument}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-highlight/50 bg-highlight px-4 py-2 font-medium tracking-[-0.04em] leading-[1.4] text-brand transition-colors hover:bg-highlight/90 disabled:cursor-not-allowed disabled:border-white/12 disabled:bg-white/8 disabled:text-white/40 ${className}`}
      style={{ fontSize: 'clamp(15px, 1.04vw, 20px)' }}
    >
      <Download
        className="shrink-0"
        style={{ width: 'clamp(17px, 1.25vw, 24px)', height: 'clamp(17px, 1.25vw, 24px)' }}
        strokeWidth={1.7}
        aria-hidden
      />
      {isDownloadingDocument ? '문서 준비 중' : 'PDF 다운로드'}
    </button>
  )
}
