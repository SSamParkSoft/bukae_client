'use client'

import { Printer } from 'lucide-react'
import type { Generation } from '@/lib/types/domain'
import type { GenerationArtifactContent } from '@/lib/services/generationArtifacts'
import { mapShootingGuideToViewModel } from '../lib/mapShootingGuideToViewModel'

function renderMarkdownFallback(text: string) {
  return text
    .split('\n')
    .map((line, index) => (
      <p key={`${index}-${line}`} className="min-h-5 whitespace-pre-wrap">
        {line}
      </p>
    ))
}

export function ShootingGuideDocumentClient({
  generation,
  artifact,
}: {
  generation: Generation | null
  artifact: GenerationArtifactContent | null
}) {
  const viewModel = generation?.shootingGuide
    ? mapShootingGuideToViewModel(generation.shootingGuide)
    : null

  return (
    <main className="min-h-screen bg-[#efefef] px-6 py-8 text-[#1d1d1d] print:bg-white print:p-0">
      <style>{`
        @page {
          size: A4;
          margin: 16mm;
        }

        @media print {
          .document-toolbar {
            display: none !important;
          }

          .document-page {
            box-shadow: none !important;
            width: auto !important;
            min-height: auto !important;
            padding: 0 !important;
          }
        }
      `}</style>

      <div className="document-toolbar mx-auto mb-5 flex w-full max-w-[210mm] justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#111] px-4 py-2 font-14-md text-white"
        >
          <Printer className="size-4" strokeWidth={1.8} aria-hidden />
          PDF 저장
        </button>
      </div>

      <article className="document-page mx-auto min-h-[297mm] w-full max-w-[210mm] bg-white px-[18mm] py-[20mm] shadow-[0_16px_48px_rgba(0,0,0,0.18)]">
        <header className="border-b border-[#1d1d1d] pb-6">
          <p className="text-sm font-medium text-[#666]">Bukae Shooting Guide</p>
          <h1 className="mt-2 text-3xl font-semibold">촬영가이드 문서</h1>
          <p className="mt-2 text-sm text-[#666]">
            Generation Request ID: {generation?.generationRequestId ?? '-'}
          </p>
        </header>

        {viewModel ? (
          <section className="mt-8 space-y-8">
            {viewModel.scenes.map((scene) => (
              <section key={scene.sceneLabel} className="break-inside-avoid border-b border-[#ddd] pb-6">
                <div className="mb-4 flex items-baseline justify-between gap-4">
                  <h2 className="text-xl font-semibold">{scene.sceneLabel}</h2>
                  <span className="text-sm text-[#666]">{scene.durationLabel}</span>
                </div>
                <p className="mb-4 text-sm leading-6 text-[#444]">{scene.description}</p>
                <table className="w-full border-collapse text-left text-sm">
                  <tbody>
                    {[
                      ['비주얼', scene.visualGuideItems],
                      ['오디오', scene.audioScriptItems],
                      ['자막', scene.subtitleScriptItems],
                      ['디렉팅', scene.planningBasisItems],
                    ].map(([label, items]) => (
                      <tr key={label as string} className="align-top">
                        <th className="w-24 border border-[#ddd] bg-[#f7f7f7] p-3 font-semibold">
                          {label as string}
                        </th>
                        <td className="border border-[#ddd] p-3">
                          {(items as typeof scene.visualGuideItems).map((item) => (
                            <div key={item.label} className="mb-3 last:mb-0">
                              <p className="font-semibold">{item.label}</p>
                              {item.lines.map((line) => (
                                <p key={line} className="mt-1 leading-6 text-[#444]">{line}</p>
                              ))}
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ))}
          </section>
        ) : (
          <section className="mt-8 text-sm leading-6">
            {artifact?.text ? renderMarkdownFallback(artifact.text) : (
              <p>표시할 촬영가이드 문서를 찾지 못했습니다.</p>
            )}
          </section>
        )}
      </article>
    </main>
  )
}
