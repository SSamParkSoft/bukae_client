// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
const api = vi.hoisted(() => ({ getMcpConnections: vi.fn(), revokeMcpConnection: vi.fn() }))
vi.mock('@/lib/services/mcpConnections', () => api)
import { ConnectedAppsPanel } from './ConnectedAppsPanel'
const connections = [
  { id: 'one', clientName: '앱 하나', scopes: ['bukae:read'], connectedAt: '2026-10-24T00:00:00Z' },
  { id: 'two', clientName: '앱 둘', scopes: ['unknown'], connectedAt: '2026-10-24T00:00:00Z' },
]
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
describe('connected apps', () => {
  it('shows friendly setup and disables the guide until configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_MCP_CONNECTION_GUIDE_URL', '')
    api.getMcpConnections.mockResolvedValue([])
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    const url = screen.getByRole('textbox', { name: '연결 주소' }) as HTMLInputElement
    expect(url.value).toBe('https://mcp.bukae.co.kr/mcp')
    expect(url.readOnly).toBe(true)
    expect(screen.getByText('ChatGPT·Claude에서도 부캐를 사용해 보세요.')).toBeTruthy()
    expect((screen.getByRole('button', { name: '연결 안내 준비 중' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByText(/Client Secret|사전 등록|지원하지 않습니다/)).toBeNull()
  })
  it('links to one configured connection guide', async () => {
    vi.stubEnv('NEXT_PUBLIC_MCP_CONNECTION_GUIDE_URL', 'https://www.notion.so/connection-guide')
    api.getMcpConnections.mockResolvedValue([])
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    const guide = screen.getByRole('link', { name: '연결 방법 보기' })
    expect(guide.getAttribute('href')).toBe('https://www.notion.so/connection-guide')
    expect(guide.getAttribute('rel')).toContain('noopener')
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })
  it.each(['javascript:alert(1)', 'http://example.com/guide', 'invalid', 'https://user:secret@example.com'])('disables an unsafe or invalid guide URL: %s', async (value) => {
    vi.stubEnv('NEXT_PUBLIC_MCP_CONNECTION_GUIDE_URL', value)
    api.getMcpConnections.mockResolvedValue([])
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    expect(screen.queryByRole('link')).toBeNull()
    expect((screen.getByRole('button', { name: '연결 안내 준비 중' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('normalizes only exact platform names and shows actual permissions and precise dates', async () => {
    api.getMcpConnections.mockResolvedValue([
      { ...connections[0], clientName: 'ChatGPT (dynamic registration)', scopes: ['reference:read', 'reference:create'] },
      { ...connections[1], clientName: 'Claude (dynamic registration)', scopes: ['future:permission'] },
      { ...connections[0], id: 'three', clientName: 'ChatGPT custom <script>', connectedAt: '2026-10-24T00:00:01Z' },
      { ...connections[0], id: 'four', clientName: 'ChatGPT' },
      { ...connections[0], id: 'five', clientName: 'Claude' },
    ])
    const { container } = render(createElement(ConnectedAppsPanel))
    await screen.findByText('ChatGPT custom <script>')
    expect(screen.getAllByRole('heading', { name: 'ChatGPT' })).toHaveLength(2)
    expect(screen.getAllByRole('heading', { name: 'Claude' })).toHaveLength(2)
    expect(screen.getByText('새 영상 분석')).toBeTruthy()
    expect(screen.getByText('추가 접근 권한 (future:permission)')).toBeTruthy()
    expect(container.querySelectorAll('script')).toHaveLength(0)
    const times = container.querySelectorAll('time')
    expect(times).toHaveLength(5)
    expect(times[0].textContent).not.toBe(times[2].textContent)
    expect(container.querySelectorAll('[data-platform="chatgpt"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-platform="claude"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-platform="generic"]')).toHaveLength(1)
  })
  it('revokes only the chosen connection when platform labels repeat', async () => {
    const duplicateApps = connections.map((connection) => ({ ...connection, clientName: 'ChatGPT (dynamic registration)' }))
    api.getMcpConnections.mockResolvedValueOnce(duplicateApps).mockResolvedValueOnce([duplicateApps[0]])
    api.revokeMcpConnection.mockResolvedValue(undefined)
    render(createElement(ConnectedAppsPanel))
    const buttons = await screen.findAllByRole('button', { name: 'ChatGPT 연결 해제' })
    fireEvent.click(buttons[1])
    expect(screen.getByText(/이미 전달된 결과는 삭제되지 않아요/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '연결 해제 확인' }))
    await waitFor(() => expect(api.revokeMcpConnection).toHaveBeenCalledExactlyOnceWith('two'))
    await waitFor(() => expect(screen.getAllByRole('heading', { name: 'ChatGPT' })).toHaveLength(1))
  })
  it('copies the server URL and announces success', async () => {
    api.getMcpConnections.mockResolvedValue([])
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    fireEvent.click(screen.getByRole('button', { name: '주소 복사' }))
    await screen.findByRole('status')
    expect(screen.getByRole('status').textContent).toBe('연결 주소를 복사했습니다.')
    expect(writeText).toHaveBeenCalledExactlyOnceWith('https://mcp.bukae.co.kr/mcp')
  })
  it.each(['unavailable', 'denied'])('offers manual copy when clipboard is %s', async (permission) => {
    api.getMcpConnections.mockResolvedValue([])
    const clipboard = permission === 'denied' ? { writeText: vi.fn().mockRejectedValue(new Error()) } : undefined
    vi.stubGlobal('navigator', { clipboard })
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    fireEvent.click(screen.getByRole('button', { name: '주소 복사' }))
    expect((await screen.findByRole('alert')).textContent).toBe('복사하지 못했습니다. 위 주소를 선택해 직접 복사해 주세요.')
    expect((screen.getByRole('textbox', { name: '연결 주소' }) as HTMLInputElement).value).toBe('https://mcp.bukae.co.kr/mcp')
  })
  it('shows loading then empty state', async () => {
    api.getMcpConnections.mockResolvedValue([])
    render(createElement(ConnectedAppsPanel))
    expect(screen.getByRole('status').textContent).toContain('불러오는 중')
    await screen.findByText('연결된 앱이 없습니다.')
  })
  it('retries load and confirms revoke; preserves the other connection', async () => {
    api.getMcpConnections.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(connections).mockResolvedValueOnce([connections[1]])
    api.revokeMcpConnection.mockResolvedValue(undefined)
    render(createElement(ConnectedAppsPanel))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    await screen.findByText('앱 하나')
    fireEvent.click(screen.getByRole('button', { name: '앱 하나 연결 해제' }))
    expect(api.revokeMcpConnection).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '취소' }))
    fireEvent.click(screen.getByRole('button', { name: '앱 하나 연결 해제' }))
    fireEvent.click(screen.getByRole('button', { name: '연결 해제 확인' }))
    await waitFor(() => expect(screen.queryByText('앱 하나')).toBeNull())
    expect(screen.getByText('앱 둘')).toBeTruthy()
    expect(api.revokeMcpConnection).toHaveBeenCalledExactlyOnceWith('one')
  })
  it('prevents duplicate submit and keeps failed connection available for retry', async () => {
    let reject!: (error: Error) => void
    api.getMcpConnections.mockResolvedValue(connections)
    api.revokeMcpConnection.mockReturnValue(new Promise((_resolve, no) => { reject = no }))
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('앱 하나')
    fireEvent.click(screen.getByRole('button', { name: '앱 하나 연결 해제' }))
    fireEvent.click(screen.getByRole('button', { name: '연결 해제 확인' }))
    const submit = screen.getByRole('button', { name: '해제 중…' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    fireEvent.click(submit)
    expect(api.revokeMcpConnection).toHaveBeenCalledOnce()
    reject(new Error())
    await screen.findByRole('alert')
    expect(screen.getByText('앱 하나')).toBeTruthy()
    expect(screen.getByRole('button', { name: '연결 해제 확인' })).toBeTruthy()
  })
})
