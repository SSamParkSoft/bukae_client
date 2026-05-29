'use client'

import { Printer } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Generation } from '@/lib/types/domain'
import type { GenerationArtifactContent } from '@/lib/services/generationArtifacts'

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={`${index}-${part}`}>{part.slice(2, -2)}</strong>
    }
    return <span key={`${index}-${part}`}>{part}</span>
  })
}

function isTableLine(line: string) {
  return line.trim().startsWith('|') && line.trim().endsWith('|')
}

function isTableSeparator(line: string) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
}

function splitTableCells(line: string) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function renderMarkdownDocument(text: string) {
  const lines = text.split('\n')
  const nodes: ReactNode[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index] ?? ''
    const trimmed = line.trim()
    const key = `${index}-${trimmed}`

    if (!trimmed) {
      index += 1
      continue
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed)
    if (heading) {
      const level = heading[1]?.length ?? 1
      const content = heading[2] ?? ''
      const HeadingTag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
      const className = level === 1
        ? 'mt-0 mb-5 text-3xl font-semibold'
        : level === 2
          ? 'mt-8 mb-3 text-2xl font-semibold'
          : 'mt-6 mb-2 text-xl font-semibold'
      nodes.push(
        <HeadingTag key={key} className={className}>
          {renderInlineMarkdown(content)}
        </HeadingTag>
      )
      index += 1
      continue
    }

    if (isTableLine(trimmed)) {
      const tableLines = []
      while (index < lines.length && isTableLine(lines[index] ?? '')) {
        tableLines.push(lines[index] ?? '')
        index += 1
      }
      const rows = tableLines
        .filter((tableLine) => !isTableSeparator(tableLine))
        .map(splitTableCells)
      const [head, ...body] = rows
      nodes.push(
        <table key={key} className="my-5 w-full break-inside-avoid border-collapse text-left text-sm">
          {head ? (
            <thead>
              <tr>
                {head.map((cell) => (
                  <th key={cell} className="border border-[#ccc] px-3 py-2 font-semibold">
                    {renderInlineMarkdown(cell)}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {body.map((row, rowIndex) => (
              <tr key={`${key}-row-${rowIndex}`}>
                {row.map((cell, cellIndex) => (
                  <td key={`${key}-cell-${rowIndex}-${cellIndex}`} className="border border-[#ccc] px-3 py-2 align-top">
                    {renderInlineMarkdown(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )
      continue
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = []
      while (index < lines.length && /^[-*]\s+/.test((lines[index] ?? '').trim())) {
        items.push((lines[index] ?? '').trim().replace(/^[-*]\s+/, ''))
        index += 1
      }
      nodes.push(
        <ul key={key} className="my-4 list-disc space-y-1 pl-6">
          {items.map((item) => (
            <li key={item}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>
      )
      continue
    }

    nodes.push(
      <p key={key} className="my-3 whitespace-pre-wrap leading-7">
        {renderInlineMarkdown(line)}
      </p>
    )
    index += 1
  }

  return nodes
}

export function ShootingGuideDocumentClient({
  generation,
  artifact,
}: {
  generation: Generation | null
  artifact: GenerationArtifactContent | null
}) {
  const documentText = artifact?.text?.trim() ?? ''

  return (
    <main className="min-h-screen bg-transparent px-6 py-8 text-[#1d1d1d] print:p-0">
      <style>{`
        @page {
          size: A4;
          margin: 16mm;
        }

        @media print {
          html,
          body {
            background: transparent !important;
          }

          .document-toolbar {
            display: none !important;
          }

          .document-content {
            max-width: none !important;
          }
        }
      `}</style>

      <div className="document-toolbar mx-auto mb-5 flex w-full max-w-[180mm] justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#111] px-4 py-2 font-14-md text-white"
        >
          <Printer className="size-4" strokeWidth={1.8} aria-hidden />
          PDF 저장
        </button>
      </div>

      <article className="document-content mx-auto w-full max-w-[180mm]" data-generation-id={generation?.generationRequestId ?? ''}>
        <section className="text-sm leading-7">
          {documentText ? renderMarkdownDocument(documentText) : (
            <p>표시할 촬영가이드 문서를 찾지 못했습니다.</p>
          )}
        </section>
      </article>
    </main>
  )
}
