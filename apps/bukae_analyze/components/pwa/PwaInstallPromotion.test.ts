// @vitest-environment jsdom
// @vitest-environment-options {"pretendToBeVisual":true}

import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PwaInstallPromotion as Promotion } from './PwaInstallPromotion'

const mocks = vi.hoisted(() => ({ usePwaInstall: vi.fn() }))
function PwaInstallPromotion({ active }: { active: boolean }) {
  return createElement(Promotion, { active, install: mocks.usePwaInstall() })
}
vi.mock('next/image', () => ({ default: ({ unoptimized: _unoptimized, ...props }: Record<string, unknown>) => createElement('img', props) }))

let mobile = false
let home: HTMLDivElement
const dismiss = vi.fn()
const requestInstall = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  mobile = false
  dismiss.mockReset()
  requestInstall.mockReset().mockResolvedValue('unavailable')
  mocks.usePwaInstall.mockReturnValue({
    isInstalled: false, isSuppressed: false, isReady: true,
    canPrompt: false, isPrompting: false, platform: 'mac-safari',
    dismiss, requestInstall,
  })
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: query === '(max-width: 639px)' && mobile, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
  home = document.createElement('div')
  home.dataset.homeEntranceComplete = 'true'
  document.body.append(home)
})

afterEach(() => {
  cleanup()
  home.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function showPromotion() {
  render(createElement(PwaInstallPromotion, { active: true }))
  await act(async () => { vi.advanceTimersByTime(1000) })
}

describe('PwaInstallPromotion', () => {
  it('waits for Chrome native installation readiness and keeps the card while prompting', async () => {
    const initial = { ...mocks.usePwaInstall(), platform: 'chromium', canPrompt: false }
    mocks.usePwaInstall.mockReturnValue(initial)
    const view = render(createElement(PwaInstallPromotion, { active: true }))
    await act(async () => { vi.advanceTimersByTime(5000) })
    expect(screen.queryByRole('region')).toBeNull()

    mocks.usePwaInstall.mockReturnValue({ ...initial, canPrompt: true })
    view.rerender(createElement(PwaInstallPromotion, { active: true }))
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('button', { name: '지금 설치' })).toBeTruthy()

    mocks.usePwaInstall.mockReturnValue({ ...initial, isPrompting: true })
    view.rerender(createElement(PwaInstallPromotion, { active: true }))
    expect(screen.getByRole('button', { name: '설치 중…' }).hasAttribute('disabled')).toBe(true)
  })

  it('shows approved copy in a desktop nonmodal card and explains Safari installation on click', async () => {
    await showPromotion()
    expect(screen.getByRole('region', { name: 'Bukae(부캐)를 앱으로 사용하기' })).toBeTruthy()
    expect(screen.getByText('앱으로 설치해서 브라우저없이 이용해보세요.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '지금 설치' })) })
    expect(requestInstall).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: 'Dock에 추가하기' })).toBeTruthy()
    expect(screen.getByText('상단 메뉴바 파일 → Dock에 추가 클릭')).toBeTruthy()
    expect(screen.getByText('공유 버튼').tagName).toBe('STRONG')
    expect(screen.getByRole('list', { name: '앱 설치 방법' }).children).toHaveLength(2)
    await act(async () => { vi.advanceTimersByTime(50) })
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(document.body.style.overflow).toBe('hidden')
    vi.useRealTimers()
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(dismiss).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await waitFor(() => expect(dismiss).toHaveBeenCalledOnce())
  })

  it('uses a mobile modal with iPhone instructions and an explicit dismissal', async () => {
    mobile = true
    mocks.usePwaInstall.mockReturnValue({ ...mocks.usePwaInstall(), platform: 'ios' })
    await showPromotion()
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true')
    expect(document.querySelector('[data-pwa-install-sheet]')).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '지금 설치' })) })
    expect(screen.getByText('홈 화면에 추가를 선택해 주세요.')).toBeTruthy()
    const steps = screen.getByRole('list', { name: '앱 설치 방법' })
    expect(steps.children).toHaveLength(3)
    expect(steps.children[0].textContent).toContain('상단의 공유 버튼')
    expect(steps.children[1].textContent).toContain('더보기')
    expect(steps.querySelector('svg.lucide-ellipsis')).toBeNull()
    expect(steps.querySelector('svg.lucide-ellipsis-vertical')).toBeNull()
    vi.useRealTimers()
    fireEvent.click(screen.getByRole('button', { name: '나중에' }))
    expect(dismiss).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await waitFor(() => expect(dismiss).toHaveBeenCalledOnce())
  })

  it('starts iOS Safari instructions with the bottom horizontal menu and leaves More without an icon', async () => {
    mobile = true
    mocks.usePwaInstall.mockReturnValue({ ...mocks.usePwaInstall(), platform: 'ios-safari' })
    await showPromotion()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '지금 설치' })) })
    const steps = screen.getByRole('list', { name: '앱 설치 방법' })
    expect(steps.children).toHaveLength(4)
    expect(steps.children[0].textContent).toContain('하단의 메뉴 버튼')
    expect(steps.children[0].querySelector('svg.lucide-ellipsis')).toBeTruthy()
    expect(steps.children[1].textContent).toContain('공유 버튼')
    expect(steps.children[1].textContent).not.toContain('상단')
    expect(steps.children[2].textContent).toContain('더보기')
    expect(steps.children[2].querySelector('svg')).toBeNull()
    expect(steps.children[3].textContent).toContain('홈 화면에 추가')
  })

  it('uses the vertical menu icon and installation shortcut instructions on Android', async () => {
    mobile = true
    mocks.usePwaInstall.mockReturnValue({ ...mocks.usePwaInstall(), platform: 'android' })
    await showPromotion()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '지금 설치' })) })
    const steps = screen.getByRole('list', { name: '앱 설치 방법' })
    expect(steps.textContent).toContain('설치 및 바로가기 만들기')
    expect(steps.querySelector('svg.lucide-ellipsis-vertical')).toBeTruthy()
    expect(steps.querySelector('svg.lucide-ellipsis')).toBeNull()
  })

  it.each(['accepted', 'dismissed'])('closes after the native install prompt is %s', async (outcome) => {
    requestInstall.mockResolvedValue(outcome)
    await showPromotion()
    vi.useRealTimers()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '지금 설치' })) })
    await waitFor(() => expect(dismiss).toHaveBeenCalledOnce())
    expect(screen.queryByRole('list', { name: '앱 설치 방법' })).toBeNull()
  })

  it('offers manual installation when the native prompt fails', async () => {
    requestInstall.mockResolvedValue('failed')
    await showPromotion()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '지금 설치' })) })
    expect(screen.getByRole('alert').textContent).toContain('설치 창을 열지 못했어요')
    expect(screen.getByRole('list', { name: '앱 설치 방법' })).toBeTruthy()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('waits until the home animation finishes before starting the display delay', async () => {
    delete home.dataset.homeEntranceComplete
    render(createElement(PwaInstallPromotion, { active: true }))
    await act(async () => { vi.advanceTimersByTime(5000) })
    expect(screen.queryByRole('region')).toBeNull()
    await act(async () => { home.dataset.homeEntranceComplete = 'true' })
    await act(async () => { vi.advanceTimersByTime(999) })
    expect(screen.queryByRole('region')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(1) })
    expect(screen.getByRole('region')).toBeTruthy()
  })

  it('gives other dialogs priority and does not reopen after an interruption', async () => {
    await showPromotion()
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    await act(async () => { document.body.append(dialog) })
    expect(screen.queryByRole('region')).toBeNull()
    await act(async () => { dialog.remove() })
    await act(async () => { vi.advanceTimersByTime(5000) })
    expect(screen.queryByRole('region')).toBeNull()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('waits while the profile menu is open', async () => {
    home.dataset.profileMenuOpen = 'true'
    await showPromotion()
    expect(screen.queryByRole('region')).toBeNull()
    await act(async () => { delete home.dataset.profileMenuOpen })
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('region')).toBeTruthy()
  })

  it.each(['isInstalled', 'isSuppressed'] as const)('hides when %s is true', async (flag) => {
    mocks.usePwaInstall.mockReturnValue({ ...mocks.usePwaInstall(), [flag]: true })
    await showPromotion()
    expect(screen.queryByRole('region')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not show UI away from home', async () => {
    render(createElement(PwaInstallPromotion, { active: false }))
    await act(async () => { vi.advanceTimersByTime(5000) })
    expect(mocks.usePwaInstall).toHaveBeenCalled()
    expect(screen.queryByRole('region')).toBeNull()
  })
})
