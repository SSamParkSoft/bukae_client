// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
const api = vi.hoisted(() => ({ getMcpConnections: vi.fn(), revokeMcpConnection: vi.fn() }))
vi.mock('@/lib/services/mcpConnections', () => api)
import { ConnectedAppsPanel } from './ConnectedAppsPanel'
const connections = [
  { id: 'one', clientName: '앱 하나', scopes: ['reference:read', 'reference:create'], connectedAt: '2026-10-24T00:00:00Z' },
  { id: 'two', clientName: '앱 둘', scopes: ['unknown'], connectedAt: '2026-10-24T00:00:00Z' },
]
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals() })
describe('connected apps', () => {
  it('shows automatic registration and granted-scope guidance without connections', async () => {
    api.getMcpConnections.mockResolvedValue([])
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    const url = screen.getByRole('textbox', { name: 'MCP 서버 URL' }) as HTMLInputElement
    expect(url.value).toBe('https://mcp.bukae.co.kr/mcp')
    expect(url.readOnly).toBe(true)
    expect(screen.getByText(/ChatGPT와 Claude/)).toBeTruthy()
    expect(screen.getByText(/자동으로 등록/)).toBeTruthy()
    expect(screen.getByText(/지금 로그인/)).toBeTruthy()
    expect(screen.getByText(/Client ID나 Client Secret을 직접 발급받거나 입력할 필요가 없습니다/)).toBeTruthy()
    expect(screen.getByText(/실제 앱 연동은 아직 검증 전/)).toBeTruthy()
    expect(screen.queryByText(/사전 등록된 연결만|부캐에 문의해 주세요/)).toBeNull()
    expect(screen.getByText(/외부 앱의 계정을 식별하지 않습니다/)).toBeTruthy()
    expect(screen.getByText(/허용한 권한에 따라 사용할 수 있는 기능이 다릅니다/)).toBeTruthy()
    expect(screen.queryByText(/새 분석 생성은 지원하지 않습니다/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Claude 공식 연결 안내' }).getAttribute('href')).toBe('https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp')
    expect(screen.queryByRole('textbox', { name: /Client/ })).toBeNull()
  })
  it('revokes only the selected registration while preserving the same app and another app', async () => {
    const registrations = [
      { id: 'chatgpt-one', clientName: 'ChatGPT', scopes: ['reference:read'], connectedAt: '2026-10-24T00:00:00Z' },
      { id: 'chatgpt-two', clientName: 'ChatGPT', scopes: ['reference:read'], connectedAt: '2026-10-25T00:00:00Z' },
      { id: 'claude', clientName: 'Claude', scopes: ['reference:read'], connectedAt: '2026-10-24T00:00:00Z' },
    ]
    api.getMcpConnections.mockResolvedValueOnce(registrations).mockResolvedValueOnce(registrations.slice(1))
    api.revokeMcpConnection.mockResolvedValue(undefined)
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('Claude')
    const selected = screen.getAllByRole('heading', { name: 'ChatGPT' })[0].closest('li')!
    fireEvent.click(within(selected).getByRole('button', { name: 'ChatGPT 연결 해제' }))
    expect(within(selected).getByText(/선택한 연결만 해제/)).toBeTruthy()
    fireEvent.click(within(selected).getByRole('button', { name: '연결 해제 확인' }))
    await waitFor(() => expect(screen.getAllByRole('heading', { name: 'ChatGPT' })).toHaveLength(1))
    expect(screen.getByRole('heading', { name: 'Claude' })).toBeTruthy()
    expect(api.revokeMcpConnection).toHaveBeenCalledExactlyOnceWith('chatgpt-one')
  })
  it('labels read and create scopes while preserving the unknown-scope fallback', async () => {
    api.getMcpConnections.mockResolvedValue(connections)
    render(createElement(ConnectedAppsPanel))
    expect(await screen.findByText('레퍼런스 조회')).toBeTruthy()
    expect(screen.getByText('레퍼런스 분석 접수')).toBeTruthy()
    expect(screen.getAllByText('추가 접근 권한')).toHaveLength(1)
  })
  it('copies the server URL and announces success', async () => {
    api.getMcpConnections.mockResolvedValue([])
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    fireEvent.click(screen.getByRole('button', { name: 'MCP URL 복사' }))
    await screen.findByRole('status')
    expect(screen.getByRole('status').textContent).toBe('MCP URL을 복사했습니다.')
    expect(writeText).toHaveBeenCalledExactlyOnceWith('https://mcp.bukae.co.kr/mcp')
  })
  it.each(['unavailable', 'denied'])('offers manual copy when clipboard is %s', async (permission) => {
    api.getMcpConnections.mockResolvedValue([])
    const clipboard = permission === 'denied' ? { writeText: vi.fn().mockRejectedValue(new Error()) } : undefined
    vi.stubGlobal('navigator', { clipboard })
    render(createElement(ConnectedAppsPanel))
    await screen.findByText('연결된 앱이 없습니다.')
    fireEvent.click(screen.getByRole('button', { name: 'MCP URL 복사' }))
    expect((await screen.findByRole('alert')).textContent).toBe('복사하지 못했습니다. 위 URL을 선택해 직접 복사해 주세요.')
    expect((screen.getByRole('textbox', { name: 'MCP 서버 URL' }) as HTMLInputElement).value).toBe('https://mcp.bukae.co.kr/mcp')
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
