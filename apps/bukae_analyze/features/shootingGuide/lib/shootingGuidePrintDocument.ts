function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInlineMarkdownToHtml(text: string) {
  return escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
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

function renderMarkdownDocumentToHtml(text: string) {
  const lines = text.split('\n')
  const html: string[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index] ?? ''
    const trimmed = line.trim()

    if (!trimmed) {
      index += 1
      continue
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed)
    if (heading) {
      const level = Math.min(heading[1]?.length ?? 1, 3)
      html.push(`<h${level}>${renderInlineMarkdownToHtml(heading[2] ?? '')}</h${level}>`)
      index += 1
      continue
    }

    if (trimmed === '---') {
      html.push('<hr>')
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
      const headerHtml = head
        ? `<thead><tr>${head.map((cell) => `<th>${renderInlineMarkdownToHtml(cell)}</th>`).join('')}</tr></thead>`
        : ''
      const bodyHtml = `<tbody>${body
        .map((row) => `<tr>${row.map((cell) => `<td>${renderInlineMarkdownToHtml(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`
      html.push(`<table>${headerHtml}${bodyHtml}</table>`)
      continue
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = []
      while (index < lines.length && /^[-*]\s+/.test((lines[index] ?? '').trim())) {
        items.push((lines[index] ?? '').trim().replace(/^[-*]\s+/, ''))
        index += 1
      }
      html.push(`<ul>${items.map((item) => `<li>${renderInlineMarkdownToHtml(item)}</li>`).join('')}</ul>`)
      continue
    }

    html.push(`<p>${renderInlineMarkdownToHtml(line)}</p>`)
    index += 1
  }

  return html.join('\n')
}

function removeForbiddenDirectionBlocks(markdown: string) {
  const lines = markdown.split('\n')
  const kept: string[] = []
  let skippingForbiddenItems = false

  for (const line of lines) {
    const trimmed = line.trim()
    if (/^[-*]\s*금지\s*연출\s*:?\s*$/.test(trimmed)) {
      skippingForbiddenItems = true
      continue
    }

    if (skippingForbiddenItems) {
      if (/^\s{2,}[-*]\s+/.test(line)) {
        continue
      }
      skippingForbiddenItems = false
    }

    kept.push(line)
  }

  return kept.join('\n')
}

export function buildShootingGuidePrintHtml(markdown: string) {
  const documentHtml = renderMarkdownDocumentToHtml(removeForbiddenDirectionBlocks(markdown).trim())

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <title>촬영가이드 & 스크립트</title>
  <style>
    @page {
      size: A4;
      margin: 14mm;
    }

    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      background: #fff;
      color: #171717;
      font-family: Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.65;
    }

    body {
      padding: 0;
    }

    article {
      width: 100%;
      max-width: 180mm;
      margin: 0 auto;
    }

    h1 {
      margin: 0 0 18px;
      font-size: 28px;
      line-height: 1.25;
      font-weight: 760;
    }

    h2 {
      break-after: avoid;
      margin: 30px 0 12px;
      padding-top: 10px;
      border-top: 1px solid #d8d8d8;
      font-size: 20px;
      line-height: 1.35;
      font-weight: 740;
    }

    h3 {
      break-after: avoid;
      margin: 18px 0 8px;
      color: #0f766e;
      font-size: 14px;
      line-height: 1.4;
      font-weight: 700;
    }

    p {
      margin: 7px 0;
      white-space: pre-wrap;
    }

    ul {
      margin: 8px 0 14px;
      padding-left: 20px;
    }

    li {
      margin: 4px 0;
    }

    table {
      width: 100%;
      margin: 16px 0 24px;
      border-collapse: collapse;
      break-inside: auto;
      font-size: 11px;
      line-height: 1.45;
    }

    tr {
      break-inside: avoid;
    }

    th,
    td {
      border: 1px solid #cfcfcf;
      padding: 7px 8px;
      text-align: left;
      vertical-align: top;
    }

    th {
      background: #f4f4f4;
      font-weight: 720;
    }

    hr {
      border: 0;
      border-top: 1px solid #e0e0e0;
      margin: 22px 0;
    }
  </style>
</head>
<body>
  <article>
    ${documentHtml || '<p>표시할 촬영가이드 문서를 찾지 못했습니다.</p>'}
  </article>
  <script>
    window.addEventListener('load', () => {
      window.setTimeout(() => window.print(), 200)
    })
  </script>
</body>
</html>`
}
