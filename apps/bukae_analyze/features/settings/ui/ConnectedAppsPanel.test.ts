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
afterEach(() => { cleanup(); vi.resetAllMocks() })
describe('connected apps', () => {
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
