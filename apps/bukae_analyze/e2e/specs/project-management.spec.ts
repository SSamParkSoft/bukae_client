import { expect, test, type Page } from '@playwright/test'
import type { HistoryItemDto } from '../../lib/types/api/history'
import ideationHistory from '../mock-api/src/fixtures/combined-history-ideation-v1/fixtures/response.json'

const categoryId = '55555555-5555-4555-8555-555555555555'
const secondCategoryId = '66666666-6666-4666-8666-666666666666'
const referenceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const projectId = '77777777-7777-4777-8777-777777777777'
const timestamp = '2026-09-22T00:00:00Z'

function fixtureItems(): HistoryItemDto[] {
  return [
    {
      itemType: 'REFERENCE', itemId: referenceId, status: 'COMPLETED', occurredAt: timestamp,
      project: null, common: null,
      reference: {
        referenceAnalysisId: referenceId, sourceId: '11111111-1111-4111-8111-111111111111',
        title: '일반 분석 카드', memo: '기존 메모', platform: 'YOUTUBE', platformVideoId: 'test-video',
        status: 'COMPLETED', failure: null, createdAt: timestamp, updatedAt: timestamp,
        categoryIds: [categoryId], thumbnailUrl: null,
      },
    },
    {
      ...ideationHistory.items[0],
      common: { ...ideationHistory.items[0].common, title: '기획 인사이트 카드', categoryIds: [categoryId] },
    } as HistoryItemDto,
    {
      itemType: 'PROJECT', itemId: projectId, status: 'COMPLETED', occurredAt: timestamp,
      reference: null, common: null,
      project: {
        projectId, title: '완료 프로젝트 카드', memo: null, categoryIds: [categoryId, secondCategoryId],
        generationRequestId: '88888888-8888-4888-8888-888888888888', generationStatus: 'COMPLETED',
        platformType: 'YOUTUBE', generationCompletedAt: timestamp, retentionPlan: null,
        expiresAt: null, remainingDays: null, retentionStatus: 'LEGACY_EXEMPT',
        createdAt: timestamp, updatedAt: timestamp,
      },
    },
  ]
}

function metadata(item: HistoryItemDto) {
  if (item.itemType === 'REFERENCE') return item.reference
  if (item.itemType === 'COMMON') return item.common
  return item.project
}

async function mockProjectManagement(page: Page) {
  const items = fixtureItems()
  let categories = [{ categoryId, name: '제품 소개', createdAt: timestamp }, { categoryId: secondCategoryId, name: '브랜드', createdAt: timestamp }]
  let failNextSave = false
  await page.route('**/api/v1/history**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'PATCH') {
      if (failNextSave) {
        failNextSave = false
        await route.fulfill({ status: 500, json: { message: '저장 실패 테스트' } })
        return
      }
      const item = items.find((candidate) => url.pathname.endsWith(`/${candidate.itemType}/${candidate.itemId}`))
      if (!item) { await route.fulfill({ status: 404 }); return }
      const body = request.postDataJSON() as { memo?: string; categoryIds?: string[]; title?: string }
      Object.assign(metadata(item), body, body.memo === '' ? { memo: null } : {})
      await route.fulfill({ json: {} })
      return
    }
    const filtered = items.filter((item) => (
      (!url.searchParams.get('itemType') || item.itemType === url.searchParams.get('itemType'))
      && (!url.searchParams.get('categoryId') || metadata(item).categoryIds?.includes(url.searchParams.get('categoryId')!))
    ))
    await route.fulfill({ json: { items: filtered, page: 0, size: 20, totalElements: filtered.length, totalPages: filtered.length ? 1 : 0, hasPrevious: false, hasNext: false } })
  })
  await page.route('**/api/v1/reference-categories**', async (route) => {
    const request = route.request()
    const id = new URL(request.url()).pathname.split('/').at(-1)
    if (request.method() === 'POST') {
      const created = { categoryId: '99999999-9999-4999-8999-999999999991', name: request.postDataJSON().name as string, createdAt: timestamp }
      categories.push(created)
      await route.fulfill({ status: 201, json: created })
    } else if (request.method() === 'PATCH') {
      const category = categories.find((entry) => entry.categoryId === id)!
      category.name = request.postDataJSON().name as string
      await route.fulfill({ json: category })
    } else if (request.method() === 'DELETE') {
      categories = categories.filter((entry) => entry.categoryId !== id)
      for (const item of items) metadata(item).categoryIds = metadata(item).categoryIds?.filter((value) => value !== id) ?? []
      await route.fulfill({ status: 204 })
    } else {
      await route.fulfill({ json: categories })
    }
  })
  return { items, failNextSave: () => { failNextSave = true } }
}

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`project filters and metadata persist at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const state = await mockProjectManagement(page)
    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: '일반 분석 카드', exact: true })).toBeVisible()
    await page.getByRole('button', { name: '유형', exact: true }).click()
    await page.getByRole('option', { name: '기획 인사이트', exact: true }).click()
    const apply = page.getByRole('button', { name: '확인', exact: true })
    if (await apply.isVisible()) await apply.click()
    await expect(page).toHaveURL(/itemType=COMMON/)
    await expect(page.getByRole('heading', { name: '기획 인사이트 카드', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: '일반 분석 카드', exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: '기획 인사이트 카드', exact: true })).toBeVisible()
    await page.goto('/projects')

    for (const title of ['일반 분석 카드', '기획 인사이트 카드', '완료 프로젝트 카드']) {
      const card = page.locator('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
      await card.getByRole('button', { name: `${title} 메뉴`, exact: true }).click()
      await card.getByRole('menuitem', { name: '메모·카테고리 편집', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '메모·카테고리 편집', exact: true })
      await dialog.getByLabel('메모', { exact: true }).fill(`${title} 수정 메모`)
      if (title === '일반 분석 카드') {
        await page.screenshot({ path: test.info().outputPath(`metadata-editor-${viewport.width}.png`) })
        await dialog.getByRole('checkbox', { name: '제품 소개', exact: true }).uncheck()
        await dialog.getByRole('checkbox', { name: '브랜드', exact: true }).check()
        state.failNextSave()
        await dialog.getByRole('button', { name: '저장', exact: true }).click()
        await expect(dialog.getByRole('alert')).toBeVisible()
        await expect(dialog.getByLabel('메모', { exact: true })).toHaveValue(`${title} 수정 메모`)
      }
      await dialog.getByRole('button', { name: '저장', exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText(`${title} 수정 메모`, { exact: true })).toBeVisible()
    }
    await page.reload()
    await expect(page.getByText('기획 인사이트 카드 수정 메모', { exact: true })).toBeVisible()
    expect(state.items.map((item) => metadata(item).memo)).toEqual([
      '일반 분석 카드 수정 메모', '기획 인사이트 카드 수정 메모', '완료 프로젝트 카드 수정 메모',
    ])
    expect(metadata(state.items[0]).categoryIds).toEqual([secondCategoryId])

    await page.getByRole('button', { name: '카테고리', exact: true }).click()
    await page.getByRole('option', { name: '제품 소개', exact: true }).click()
    await page.getByRole('button', { name: '확인', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`categoryId=${categoryId}`))
    await page.getByRole('button', { name: '카테고리', exact: true }).click()
    const categoryMenuBounds = await page.getByRole('listbox', { name: '카테고리 목록', exact: true }).boundingBox()
    expect(categoryMenuBounds!.x).toBeGreaterThanOrEqual(0)
    expect(categoryMenuBounds!.x + categoryMenuBounds!.width).toBeLessThanOrEqual(viewport.width)
    await page.getByRole('button', { name: '카테고리 설정', exact: true }).click()
    const settings = page.getByRole('dialog', { name: '카테고리 설정', exact: true })
    await settings.getByLabel('새 카테고리 이름', { exact: true }).fill('새 카테고리')
    await settings.getByRole('button', { name: '추가', exact: true }).click()
    await expect(settings.getByText('새 카테고리', { exact: true })).toBeVisible()
    await page.screenshot({ path: test.info().outputPath(`category-settings-${viewport.width}.png`) })
    await settings.getByRole('button', { name: '제품 소개 이름 수정', exact: true }).click()
    await settings.getByLabel('제품 소개 이름 수정', { exact: true }).fill('제품 변경')
    await settings.getByRole('button', { name: '저장', exact: true }).click()
    await expect(settings.getByText('제품 변경', { exact: true })).toBeVisible()
    await settings.getByRole('button', { name: '제품 변경 삭제', exact: true }).click()
    await expect(settings.getByText('카테고리 연결만 제거되며 프로젝트와 분석 기록은 그대로 보존됩니다.', { exact: true })).toBeVisible()
    await settings.getByRole('button', { name: '삭제 확인', exact: true }).click()
    await expect(settings.getByText('제품 변경', { exact: true })).toHaveCount(0)
    await expect(page).not.toHaveURL(/categoryId=/)
    await settings.getByRole('button', { name: '카테고리 설정 닫기', exact: true }).click()
    await page.reload()
    await expect(page.locator('article')).toHaveCount(3)
    expect(metadata(state.items[1]).categoryIds).toEqual([])
    expect(metadata(state.items[2]).categoryIds).toEqual([secondCategoryId])
    await expect(page.getByRole('heading', { name: '완료 프로젝트 카드', exact: true })).toBeVisible()

    await page.getByRole('button', { name: '일반 분석 카드 메뉴', exact: true }).click()
    await page.getByRole('menuitem', { name: '메모·카테고리 편집', exact: true }).click()
    const editor = page.getByRole('dialog', { name: '메모·카테고리 편집', exact: true })
    await editor.getByLabel('메모', { exact: true }).fill('')
    await editor.getByRole('checkbox', { name: '브랜드', exact: true }).uncheck()
    await editor.getByRole('button', { name: '저장', exact: true }).click()
    await expect(editor).toBeHidden()
    await page.reload()
    await expect(page.getByText('일반 분석 카드 수정 메모', { exact: true })).toHaveCount(0)
    expect(metadata(state.items[0]).categoryIds).toEqual([])
    expect(metadata(state.items[0]).memo).toBeNull()
    await page.screenshot({ path: test.info().outputPath(`projects-${viewport.width}.png`), fullPage: true })
  })
}

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`reference metadata hover preserves card actions at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const state = await mockProjectManagement(page)
    const reference = state.items[0]
    if (reference.itemType !== 'REFERENCE') throw new Error('Expected reference fixture')
    reference.reference.sourceMetadata = {
      collectedAt: '2026-10-27T05:30:00Z', viewCount: 3284000,
      likeCount: 0, commentCount: 1892, shareCount: 12000, saveCount: 34000,
    }
    await page.goto('/projects')
    const card = page.locator('article').filter({ has: page.getByRole('heading', { name: '일반 분석 카드', exact: true }) })
    await expect(card).toBeVisible()
    const overlay = card.locator('[data-source-metadata]')
    await expect(overlay).toHaveCSS('opacity', '0')
    if (viewport.width === 1440) await card.hover()
    await card.getByRole('link').focus()
    await expect(overlay).toHaveCSS('opacity', '1')
    await expect(overlay).toContainText('328.4만')
    await expect(overlay.locator('dl > div').filter({ hasText: '좋아요' }).locator('dd')).toHaveText('0')
    await expect(overlay).toContainText('10.27 14:30 수집 (KST)')
    await expect(card.getByRole('status', { name: '상태: 완료' })).toBeVisible()
    await page.screenshot({ path: test.info().outputPath(`actual-hover-${viewport.width}.png`) })
    if (viewport.width === 390) {
      const stamp = overlay.locator('time')
      await stamp.scrollIntoViewIfNeeded()
      const stampBounds = await stamp.boundingBox()
      const statsBounds = await overlay.locator('div').first().boundingBox()
      expect(stampBounds!.y).toBeGreaterThanOrEqual(statsBounds!.y)
      expect(stampBounds!.y + stampBounds!.height).toBeLessThanOrEqual(statsBounds!.y + statsBounds!.height + 1)
      await expect(overlay.locator('dd').last()).toHaveText('3.4만')
      await page.screenshot({ path: test.info().outputPath('actual-hover-390-scrolled.png') })
    }
    const footer = card.getByRole('heading', { name: '일반 분석 카드', exact: true })
    const overlayBox = await overlay.boundingBox()
    const footerBox = await footer.boundingBox()
    expect(overlayBox!.y + overlayBox!.height).toBeLessThanOrEqual(footerBox!.y)
    // Selection is still the existing whole-card action, without a nested CTA.
    await page.getByRole('button', { name: '선택', exact: true }).click()
    await expect(overlay).toHaveCount(0)
    await card.getByRole('link').click()
    await expect(card.getByRole('checkbox', { name: '일반 분석 카드 선택' })).toBeChecked()
    await page.getByRole('button', { name: '취소', exact: true }).click()
    // Old snapshots keep a usable analysis link and omit unavailable counters.
    reference.reference.sourceMetadata = null
    await page.reload()
    await card.getByRole('link').focus()
    await expect(card.locator('[data-source-metadata]')).toContainText('분석 보기')
    await expect(card.locator('[data-source-metadata] dl')).toHaveCount(0)
    await page.screenshot({ path: test.info().outputPath(`actual-no-metadata-${viewport.width}.png`) })
    await expect(card.getByRole('link')).toHaveAttribute('href', `/reference?referenceAnalysisId=${referenceId}`)
    await card.getByRole('link').press('Enter')
    await expect(page).toHaveURL(new RegExp(`referenceAnalysisId=${referenceId}`))
  })
}


test('narrow reference cards keep long titles and memos below metadata', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 844 })
  const state = await mockProjectManagement(page)
  const item = state.items[0]
  if (item.itemType !== 'REFERENCE') throw new Error('Expected reference')
  item.reference.title = '아주 긴 제목도 카드 너비를 넘어가지 않도록 확인하는 제목입니다 '.repeat(3)
  item.reference.memo = '아주 긴 메모 내용입니다 '.repeat(15)
  item.reference.sourceMetadata = { viewCount: 3284000, likeCount: 216000, commentCount: 1892, shareCount: 12000, saveCount: 34000, collectedAt: '2026-10-27T05:30:00Z' }
  await page.goto('/projects')
  const card = page.locator('article').first()
  await card.getByRole('link').focus()
  await expect(card.locator('[data-source-metadata]')).toHaveCSS('opacity', '1')
  await page.screenshot({ path: test.info().outputPath('actual-long-narrow.png') })
  const stats = card.locator('[data-source-metadata] > div')
  await stats.locator('time').scrollIntoViewIfNeeded()
  const stampBounds = await stats.locator('time').boundingBox()
  const statsBounds = await stats.boundingBox()
  expect(stampBounds!.y + stampBounds!.height).toBeLessThanOrEqual(statsBounds!.y + statsBounds!.height + 1)
  expect(stampBounds!.y).toBeGreaterThanOrEqual(statsBounds!.y)
  await expect(stats.locator('dd').last()).toHaveText('3.4만')
  await page.screenshot({ path: test.info().outputPath('actual-long-narrow-scrolled.png') })
  const overlay = await card.locator('[data-source-metadata]').boundingBox()
  const footer = await card.getByRole('heading').boundingBox()
  expect(overlay!.y + overlay!.height).toBeLessThanOrEqual(footer!.y)
  expect(await card.evaluate((element) => Array.from(element.querySelectorAll('[data-source-metadata], h3')).every((child) => child.getBoundingClientRect().right <= element.getBoundingClientRect().right))).toBe(true)
})
