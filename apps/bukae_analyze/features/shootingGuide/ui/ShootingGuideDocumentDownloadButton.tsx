'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { buildShootingGuidePrintHtml } from '@/features/shootingGuide/lib/shootingGuidePrintDocument'
import { getGenerationArtifactContent } from '@/lib/services/generationArtifacts'

export function ShootingGuideDocumentDownloadButton({
  projectId,
  generationRequestId,
}: {
  projectId: string | null
  generationRequestId: string | null
}) {
  const [isDownloadingDocument, setIsDownloadingDocument] = useState(false)
  const canDownloadDocument = Boolean(projectId && generationRequestId)

  const handleDownloadDocument = async () => {
    if (!projectId || !generationRequestId || typeof window === 'undefined') {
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
      printWindow.document.write(buildShootingGuidePrintHtml(artifact.text))
      printWindow.document.close()
      printWindow.focus()
    } catch {
      window.alert('PDF 문서를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.')
    } finally {
      setIsDownloadingDocument(false)
    }
  }

  if (!canDownloadDocument) return null

  return (
    <button
      type="button"
      onClick={handleDownloadDocument}
      disabled={isDownloadingDocument}
      className="absolute right-6 top-12 inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/8 px-4 py-2 font-14-md text-white/70 transition-colors hover:border-highlight/45 hover:bg-highlight/10 hover:text-highlight disabled:cursor-not-allowed disabled:opacity-55"
    >
      <Download className="size-4" strokeWidth={1.8} aria-hidden />
      {isDownloadingDocument ? '문서 준비 중' : 'PDF 다운로드'}
    </button>
  )
}
