import type { ShootingGuideViewModel } from '@/features/shootingGuide/types/viewModel'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInlineMarkdownToHtml(text: string) {
  return escapeHtml(text.replace(/<br\s*\/?>/gi, ' / ')).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

function renderListItemMarkdownToHtml(text: string) {
  const html = renderInlineMarkdownToHtml(text)
  return html.replace(/^([^:<]{1,30}[:：])\s*/, '<strong>$1</strong> ')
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

function isShotListHeader(cells: string[]) {
  const normalized = cells.map((cell) => cell.replace(/\s/g, ''))
  return ['타임라인', '화면/피사체', '나레이션', '카메라', '감독지시'].every((header) => normalized.includes(header))
}

function isSceneHeadingText(value: string) {
  return /^(?:SCENE[_\s]*\d+|Scene\s+\d+)(?:\b|\s|[.:·\-−–])/i.test(value)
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

    if (trimmed === ':::bukae-script-fixed-grid') {
      html.push('<section class="scene-script-grid">')
      index += 1
      continue
    }

    if (trimmed === ':::bukae-script-column') {
      html.push('<div class="scene-script-column">')
      index += 1
      continue
    }

    if (trimmed === ':::bukae-fixed-overlay-column') {
      html.push('</div><div class="scene-fixed-overlay-column">')
      index += 1
      continue
    }

    if (trimmed === ':::bukae-script-fixed-grid-end') {
      html.push('</div></section>')
      index += 1
      continue
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed)
    if (heading) {
      const level = Math.min(heading[1]?.length ?? 1, 3)
      const headingText = heading[2] ?? ''
      const className = level === 2 && isSceneHeadingText(headingText) ? ' class="scene-print-heading"' : ''
      html.push(`<h${level}${className}>${renderInlineMarkdownToHtml(headingText)}</h${level}>`)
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
      const shotListColgroup = head && isShotListHeader(head)
        ? '<colgroup><col style="width: 13%"><col style="width: 24%"><col style="width: 20%"><col style="width: 19%"><col style="width: 24%"></colgroup>'
        : ''
      const headerHtml = head
        ? `<thead><tr>${head.map((cell) => `<th>${renderInlineMarkdownToHtml(cell)}</th>`).join('')}</tr></thead>`
        : ''
      const bodyHtml = `<tbody>${body
        .map((row) => `<tr>${row.map((cell) => `<td>${renderInlineMarkdownToHtml(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`
      html.push(`<table>${shotListColgroup}${headerHtml}${bodyHtml}</table>`)
      continue
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = []
      while (index < lines.length && /^[-*]\s+/.test((lines[index] ?? '').trim())) {
        items.push((lines[index] ?? '').trim().replace(/^[-*]\s+/, ''))
        index += 1
      }
      html.push(`<ul>${items.map((item) => `<li>${renderListItemMarkdownToHtml(item)}</li>`).join('')}</ul>`)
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

function removeMarkdownSections(markdown: string, headingPatterns: RegExp[]) {
  const lines = markdown.split('\n')
  const kept: string[] = []
  let skippingLevel: number | null = null

  for (const line of lines) {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line.trim())
    if (heading && skippingLevel !== null && heading[1].length <= skippingLevel) {
      skippingLevel = null
    }

    if (skippingLevel !== null) continue

    if (heading && headingPatterns.some((pattern) => pattern.test(heading[2] ?? ''))) {
      skippingLevel = heading[1].length
      continue
    }

    kept.push(line)
  }

  return kept.join('\n')
}

function removeReferenceMappingSections(markdown: string) {
  return removeMarkdownSections(markdown, [/레퍼런스\s*매핑/i, /reference\s*mapping/i])
    .split('\n')
    .filter((line) => !/레퍼런스\s*매핑|reference\s*mapping/i.test(line))
    .join('\n')
}

function getSceneNumberFromLabel(value: string) {
  const match = /SCENE\s*_?\s*(\d+)/i.exec(value)
  return match?.[1] ?? null
}

function getSceneScriptLines(scene: ShootingGuideViewModel['scenes'][number]) {
  return scene.audioScriptItems
    .flatMap((item) => item.lines)
    .map((line) => line.trim())
    .filter(Boolean)
}

function getSceneFixedOverlayLines(scene: ShootingGuideViewModel['scenes'][number]) {
  return scene.fixedOverlayItems
    .flatMap((item) => item.lines)
    .map((line) => line.trim())
    .filter(Boolean)
}

function getSceneScriptMap(viewModel: ShootingGuideViewModel) {
  return new Map(
    viewModel.scenes.map((scene) => {
      const sceneNumber = getSceneNumberFromLabel(scene.sceneLabel)
      return [
        sceneNumber ? `SCENE_${sceneNumber}` : scene.sceneLabel,
        {
          scriptLines: getSceneScriptLines(scene),
          fixedOverlayLines: getSceneFixedOverlayLines(scene),
        },
      ]
    })
  )
}

function buildAllScriptsSection(viewModel: ShootingGuideViewModel) {
  const lines = ['## 스크립트']

  viewModel.scenes.forEach((scene) => {
    const scriptLines = getSceneScriptLines(scene)
    if (scriptLines.length === 0) return
    lines.push('', `### ${scene.sceneLabel} (${scene.durationLabel})`, ...scriptLines)

    const fixedOverlayLines = getSceneFixedOverlayLines(scene)
    if (fixedOverlayLines.length > 0) {
      lines.push('', '**고정자막**', ...fixedOverlayLines)
    }
  })

  return lines.join('\n')
}

function buildSceneScriptSection(
  headingLevel: number,
  scriptLines: string[],
  fixedOverlayLines: string[]
) {
  if (fixedOverlayLines.length > 0) {
    return [
      ':::bukae-script-fixed-grid',
      ':::bukae-script-column',
      `${'#'.repeat(headingLevel)} 스크립트`,
      ...scriptLines,
      ':::bukae-fixed-overlay-column',
      `${'#'.repeat(headingLevel)} 고정자막`,
      ...fixedOverlayLines,
      ':::bukae-script-fixed-grid-end',
    ].join('\n')
  }

  const lines = [`${'#'.repeat(headingLevel)} 스크립트`, ...scriptLines]

  return lines.join('\n')
}

function replaceScriptSections(markdown: string, viewModel: ShootingGuideViewModel) {
  const lines = markdown.split('\n')
  const kept: string[] = []
  let skippingLevel: number | null = null
  let replaced = false
  let currentSceneKey: string | null = null
  const scriptByScene = getSceneScriptMap(viewModel)

  for (const line of lines) {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line.trim())
    if (heading && skippingLevel !== null && heading[1].length <= skippingLevel) {
      skippingLevel = null
    }

    if (skippingLevel !== null) continue

    const headingText = heading?.[2] ?? ''
    const isDocumentTitle = heading?.[1].length === 1 && /촬영가이드\s*&\s*스크립트/.test(headingText)
    const isScriptHeading = heading && !isDocumentTitle && /(?:^|\s)(?:오디오\s*)?스크립트(?:\s|$)/i.test(headingText)
    const sceneNumber = heading ? getSceneNumberFromLabel(headingText) : null

    if (heading && sceneNumber) {
      currentSceneKey = `SCENE_${sceneNumber}`
    }

    if (isScriptHeading) {
      const sceneScript = currentSceneKey ? scriptByScene.get(currentSceneKey) : null
      if (sceneScript && sceneScript.scriptLines.length > 0) {
        kept.push(buildSceneScriptSection(
          heading[1].length,
          sceneScript.scriptLines,
          sceneScript.fixedOverlayLines
        ))
        replaced = true
      } else if (!replaced) {
        kept.push(buildAllScriptsSection(viewModel))
        replaced = true
      }
      skippingLevel = heading[1].length
      continue
    }

    kept.push(line)
  }

  if (!replaced) {
    kept.push('', buildAllScriptsSection(viewModel))
  }

  return kept.join('\n')
}

function removeScriptLabelLines(markdown: string) {
  return markdown
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim()
      if (!trimmed) return true
      if (isTableLine(trimmed)) return true
      return !/^[-*]?\s*(?:\*\*)?\s*(?:자막|필수\s*멘트|나레이션)(?:\*\*)?\s*[:：]/i.test(trimmed)
    })
    .join('\n')
}

function mergeStandaloneBulletLabels(markdown: string) {
  const lines = markdown.split('\n')
  const merged: string[] = []

  for (let index = 0; index < lines.length; index += 1) {
    const current = lines[index] ?? ''
    const next = lines[index + 1] ?? ''
    const currentLabel = /^(\s*[-*]\s+)([^:\n：]+[:：])\s*$/.exec(current)
    const nextItem = /^\s*[-*]\s+(.+)$/.exec(next)

    if (currentLabel && nextItem) {
      merged.push(`${currentLabel[1]}${currentLabel[2]} ${nextItem[1]}`)
      index += 1
      continue
    }

    merged.push(current)
  }

  return merged.join('\n')
}

function compactTableCell(value: string) {
  return value.replace(/\|/g, '/').trim()
}

function findHeaderIndex(cells: string[], patterns: RegExp[]) {
  return cells.findIndex((cell) => {
    const normalized = cell.replace(/\s/g, '')
    return patterns.some((pattern) => pattern.test(normalized))
  })
}

function normalizeShotListTables(markdown: string, viewModel: ShootingGuideViewModel) {
  const shotListTable = buildShotListTableFromScenes(viewModel)
  let replacingShotListTable = false

  return markdown
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!isTableLine(trimmed)) {
        replacingShotListTable = false
        return line
      }

      const cells = splitTableCells(line)
      const timelineIndex = findHeaderIndex(cells, [/^(?:타임라인|시간|씬)$/])
      const visualIndex = findHeaderIndex(cells, [/화면\/?피사체|피사체|비주얼/])
      const directorIndex = findHeaderIndex(cells, [/감독지시|AI촬영감독코멘트|촬영감독코멘트|감독/])

      if (timelineIndex >= 0 && visualIndex >= 0 && directorIndex >= 0) {
        replacingShotListTable = true
        return shotListTable
      }

      if (replacingShotListTable) return null
      return line
    })
    .filter((line): line is string => line !== null)
    .join('\n')
}

function getSceneItemLines(
  scene: ShootingGuideViewModel['scenes'][number],
  source: 'visual' | 'planning',
  labelPatterns: RegExp[]
) {
  const items = source === 'visual' ? scene.visualGuideItems : scene.planningBasisItems
  return items
    .filter((item) => {
      const normalized = item.label.replace(/\s/g, '')
      return labelPatterns.some((pattern) => pattern.test(normalized))
    })
    .flatMap((item) => item.lines)
    .map((line) => line.trim())
    .filter(Boolean)
}

function buildShotListTableFromScenes(viewModel: ShootingGuideViewModel) {
  const rows = [
    '| 타임라인 | 화면/피사체 | 나레이션 | 카메라 | 감독지시 |',
    '| --- | --- | --- | --- | --- |',
  ]

  viewModel.scenes.forEach((scene) => {
    const visual = getSceneItemLines(scene, 'visual', [/화면\/?피사체/, /피사체/])
    const camera = getSceneItemLines(scene, 'visual', [/카메라/])
    const director = getSceneItemLines(scene, 'planning', [/AI디렉팅/, /디렉팅/, /감독지시/, /촬영감독코멘트/, /감독/])
    const narration = getSceneScriptLines(scene)

    rows.push(
      `| ${compactTableCell(scene.durationLabel)} | ${compactTableCell(visual.join(' / '))} | ${compactTableCell(narration.join(' / '))} | ${compactTableCell(camera.join(' / '))} | ${compactTableCell(director.join(' / '))} |`
    )
  })

  return rows.join('\n')
}

function buildReferenceCaptureSection(scene: ShootingGuideViewModel['scenes'][number]) {
  const captures = (scene.referenceCaptures ?? [])
  if (captures.length === 0) return ''

  const captureHtml = captures
    .map((capture) => `
      <figure class="reference-capture-card">
        <img src="${escapeHtml(capture.imageUrl)}" alt="${escapeHtml(scene.sceneLabel)} 레퍼런스 캡쳐">
        <figcaption>${escapeHtml(capture.label)}</figcaption>
      </figure>
    `)
    .join('')

  return `
    <section class="reference-capture-section">
      <h3>레퍼런스 캡쳐</h3>
      <div class="reference-capture-strip">
        ${captureHtml}
      </div>
    </section>
  `
}

function injectReferenceCapturesIntoSceneSections(
  html: string,
  viewModel: ShootingGuideViewModel
) {
  let result = html

  viewModel.scenes.forEach((scene, index) => {
    const captureHtml = buildReferenceCaptureSection(scene)
    if (!captureHtml) return

    const sceneNumber = getSceneNumberFromLabel(scene.sceneLabel)
    if (!sceneNumber) return

    const currentHeading = findSceneHeading(result, sceneNumber)
    if (!currentHeading) return

    const currentIndex = result.indexOf(currentHeading)
    if (currentIndex < 0) return

    const nextScene = viewModel.scenes.slice(index + 1).find((candidate) => {
      const nextSceneNumber = getSceneNumberFromLabel(candidate.sceneLabel)
      const nextHeading = nextSceneNumber ? findSceneHeading(result, nextSceneNumber, currentIndex + currentHeading.length) : null
      return nextHeading ? result.indexOf(nextHeading, currentIndex + currentHeading.length) >= 0 : false
    })
    const nextSceneNumber = nextScene ? getSceneNumberFromLabel(nextScene.sceneLabel) : null
    const nextHeading = nextSceneNumber ? findSceneHeading(result, nextSceneNumber, currentIndex + currentHeading.length) : null
    const nextIndex = nextHeading ? result.indexOf(nextHeading, currentIndex + currentHeading.length) : -1
    const nextDocumentSectionIndex = findNextDocumentSectionIndex(result, currentIndex + currentHeading.length)
    const insertIndex = nextIndex >= 0 ? nextIndex : nextDocumentSectionIndex >= 0 ? nextDocumentSectionIndex : result.length
    const beforeInsert = result.slice(0, insertIndex).replace(/\s*<hr>\s*$/i, '\n')

    result = `${beforeInsert}\n${captureHtml}\n${result.slice(insertIndex)}`
  })

  return result
}

function findSceneHeading(html: string, sceneNumber: string, fromIndex = 0) {
  const escapedSceneNumber = sceneNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(
    `<h[23][^>]*>(?:SCENE[_\\s]*${escapedSceneNumber}|Scene\\s+${escapedSceneNumber})(?:\\b|\\s|[.:·\\-−–])[^<]*</h[23]>`,
    'i'
  )
  const match = pattern.exec(html.slice(fromIndex))
  return match ? match[0] : null
}

function findNextDocumentSectionIndex(html: string, fromIndex: number) {
  const rest = html.slice(fromIndex)
  const candidates = [
    /<h[12][^>]*>[^<]+<\/h[12]>/i.exec(rest)?.index,
    /<table>/i.exec(rest)?.index,
  ].filter((index): index is number => typeof index === 'number')

  return candidates.length > 0 ? fromIndex + Math.min(...candidates) : -1
}

function normalizeSceneLabels(markdown: string) {
  return markdown
    .replace(/SCENE\s+(\d+)\s*:[^|\n]*/gi, 'SCENE_$1')
    .replace(/^(\s*#{1,3}\s+)Scene\s+(\d+)(?:\s*[.:·\-−–]\s*[^\n]*)?$/gim, '$1SCENE_$2')
}

function getMarkdownHeading(line: string) {
  const heading = /^(#{1,6})\s+(.+)$/.exec(line.trim())
  return heading ? { level: heading[1]?.length ?? 1, text: heading[2] ?? '' } : null
}

function findSectionEnd(lines: string[], startIndex: number, fallbackEndIndex = lines.length) {
  const heading = getMarkdownHeading(lines[startIndex] ?? '')
  if (!heading) return fallbackEndIndex

  for (let index = startIndex + 1; index < fallbackEndIndex; index += 1) {
    const nextHeading = getMarkdownHeading(lines[index] ?? '')
    if (nextHeading && nextHeading.level <= heading.level) return index
  }

  return fallbackEndIndex
}

function findScriptSectionEnd(lines: string[], startIndex: number, fallbackEndIndex: number) {
  if ((lines[startIndex] ?? '').trim() === ':::bukae-script-fixed-grid') {
    const endIndex = lines.findIndex((line, index) => index > startIndex && line.trim() === ':::bukae-script-fixed-grid-end')
    return endIndex >= 0 && endIndex < fallbackEndIndex ? endIndex + 1 : fallbackEndIndex
  }

  return findSectionEnd(lines, startIndex, fallbackEndIndex)
}

function reorderSceneScriptSections(markdown: string) {
  const lines = markdown.split('\n')
  const reordered: string[] = []
  let index = 0

  while (index < lines.length) {
    const heading = getMarkdownHeading(lines[index] ?? '')
    if (!heading || heading.level !== 2 || !isSceneHeadingText(heading.text)) {
      reordered.push(lines[index] ?? '')
      index += 1
      continue
    }

    const sceneStartIndex = index
    let sceneEndIndex = lines.length
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const nextHeading = getMarkdownHeading(lines[cursor] ?? '')
      if (nextHeading && nextHeading.level <= 2) {
        sceneEndIndex = cursor
        break
      }
    }

    const sceneLines = lines.slice(sceneStartIndex, sceneEndIndex)
    const scriptStartIndex = sceneLines.findIndex((line) => {
      const trimmed = line.trim()
      const sceneHeading = getMarkdownHeading(line)
      return trimmed === ':::bukae-script-fixed-grid' || Boolean(sceneHeading && sceneHeading.level === 3 && /^스크립트$/i.test(sceneHeading.text.trim()))
    })
    const directorStartIndex = sceneLines.findIndex((line) => {
      const sceneHeading = getMarkdownHeading(line)
      return Boolean(sceneHeading && sceneHeading.level === 3 && /AI\s*촬영감독\s*코멘트/i.test(sceneHeading.text))
    })

    if (scriptStartIndex >= 0 && directorStartIndex >= 0 && scriptStartIndex < directorStartIndex) {
      const scriptEndIndex = findScriptSectionEnd(sceneLines, scriptStartIndex, sceneLines.length)
      const scriptLines = sceneLines.slice(scriptStartIndex, scriptEndIndex)
      const withoutScript = [
        ...sceneLines.slice(0, scriptStartIndex),
        ...sceneLines.slice(scriptEndIndex),
      ]
      const nextDirectorStartIndex = withoutScript.findIndex((line) => {
        const sceneHeading = getMarkdownHeading(line)
        return Boolean(sceneHeading && sceneHeading.level === 3 && /AI\s*촬영감독\s*코멘트/i.test(sceneHeading.text))
      })
      const directorEndIndex = findSectionEnd(withoutScript, nextDirectorStartIndex, withoutScript.length)

      reordered.push(
        ...withoutScript.slice(0, directorEndIndex),
        '',
        ...scriptLines,
        ...withoutScript.slice(directorEndIndex)
      )
    } else {
      reordered.push(...sceneLines)
    }

    index = sceneEndIndex
  }

  return reordered.join('\n')
}

function normalizePdfMarkdown(markdown: string, viewModel: ShootingGuideViewModel) {
  const normalized = normalizeShotListTables(
    removeScriptLabelLines(
      replaceScriptSections(
        removeMarkdownSections(
          removeReferenceMappingSections(markdown),
          [/자막\s*스크립트/i, /필수\s*멘트/i]
        ),
        viewModel
      )
    ),
    viewModel
  )
    .replace(/기획\s*및\s*산출\s*근거/g, 'AI 촬영감독 코멘트')
    .replace(/오디오\s*스크립트/g, '스크립트')
    .replace(/<br\s*\/?>/gi, ' / ')
    .split('\n')
    .map((line) => normalizeSceneLabels(line))
    .join('\n')

  return mergeStandaloneBulletLabels(reorderSceneScriptSections(normalized))
    .replace(/\n---\n+(?=(?::::bukae-script-fixed-grid|#{1,6}\s+스크립트))/g, '\n')
}

export function buildShootingGuidePrintHtml(markdown: string, viewModel: ShootingGuideViewModel) {
  const documentHtml = injectReferenceCapturesIntoSceneSections(renderMarkdownDocumentToHtml(
    removeForbiddenDirectionBlocks(normalizePdfMarkdown(markdown, viewModel)).trim()
  ), viewModel)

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

    h2.scene-print-heading {
      break-before: page;
      margin-top: 0;
    }

    h1 + h2.scene-print-heading {
      break-before: auto;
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

    .scene-script-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 14px;
      break-inside: avoid;
      margin: 14px 0 16px;
      align-items: start;
    }

    .scene-script-column,
    .scene-fixed-overlay-column {
      min-width: 0;
    }

    .scene-script-grid h3 {
      margin-top: 0;
    }

    .scene-script-grid p {
      margin: 5px 0;
    }

    .reference-capture-section {
      break-inside: avoid;
      margin: 18px 0 18px;
    }

    .reference-capture-section h2 {
      margin-top: 0;
    }

    .reference-capture-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      align-items: start;
    }

    .reference-capture-card {
      margin: 0;
      break-inside: avoid;
    }

    .reference-capture-card img {
      display: block;
      width: 100%;
      aspect-ratio: 9 / 16;
      object-fit: cover;
      border: 1px solid #d4d4d4;
      border-radius: 8px;
      background: #f4f4f4;
    }

    .reference-capture-card figcaption {
      margin-top: 4px;
      color: #525252;
      font-size: 10px;
      text-align: center;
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
