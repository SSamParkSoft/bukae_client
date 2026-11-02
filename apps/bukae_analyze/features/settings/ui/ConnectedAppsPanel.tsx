'use client'

import { useEffect, useRef, useState } from 'react'
import type { McpConnection } from '@/lib/types/domain/mcpConnections'
import { getMcpConnections, revokeMcpConnection } from '@/lib/services/mcpConnections'

const buttonClass = 'rounded-lg border border-white/15 px-3 py-2 font-13-md text-white/80 hover:bg-white/10 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight'
const mcpUrl = 'https://mcp.bukae.co.kr/mcp'

export function ConnectedAppsPanel() {
  const [connections, setConnections] = useState<McpConnection[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [reload, setReload] = useState(0)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [revokeError, setRevokeError] = useState(false)
  const [notice, setNotice] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const busy = useRef(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const lastConfirmId = useRef<string | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    let active = true
    getMcpConnections().then(
      (value) => { if (active) { setConnections(value); setLoadError(false) } },
      () => { if (active) setLoadError(true) },
    )
    return () => { active = false }
  }, [reload])

  useEffect(() => {
    if (confirmId) {
      lastConfirmId.current = confirmId
      cancelRef.current?.focus()
    } else if (lastConfirmId.current) {
      const trigger = triggerRefs.current[lastConfirmId.current]
      const target = trigger ?? headingRef.current
      target?.focus()
    }
  }, [confirmId])

  const retry = () => {
    setLoadError(false)
    setReload((value) => value + 1)
  }

  const copyUrl = async () => {
    setCopyState('idle')
    try {
      await navigator.clipboard.writeText(mcpUrl)
      if (mounted.current) setCopyState('copied')
    } catch {
      // Keep the URL selectable when browser clipboard permission is unavailable.
      if (mounted.current) setCopyState('failed')
    }
  }

  const revoke = async (id: string) => {
    if (busy.current) return
    busy.current = true
    setRevoking(true)
    setRevokeError(false)
    try {
      await revokeMcpConnection(id)
      if (!mounted.current) return
      // Remove only after confirmed success; refresh reconciles the remaining active connections.
      setConnections((value) => value?.filter((connection) => connection.id !== id) ?? [])
      setConfirmId(null)
      setNotice('연결을 해제했습니다.')
      setReload((value) => value + 1)
    } catch {
      if (mounted.current) setRevokeError(true)
    } finally {
      busy.current = false
      if (mounted.current) setRevoking(false)
    }
  }

  return (
    <section aria-labelledby="connected-apps-title" className="space-y-5">
      <div>
        <h3 ref={headingRef} tabIndex={-1} id="connected-apps-title" className="font-18-md">연결된 앱</h3>
        <p className="mt-2 font-13-reg text-white/55">부캐 계정에 접근을 허용한 앱을 확인하고 연결을 해제할 수 있습니다.</p>
      </div>
      <div className="space-y-3 rounded-xl border border-white/10 p-4 font-13-reg text-white/70">
        <h4 className="font-15-md text-white">AI 앱에서 부캐 연결하기</h4>
        <p>ChatGPT와 Claude의 사용자 지정 MCP 연결을 위한 안내입니다. Client ID나 Client Secret을 직접 발급받거나 입력할 필요가 없습니다.</p>
        <div className="space-y-2">
          <label htmlFor="mcp-server-url" className="block text-white/80">MCP 서버 URL</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="mcp-server-url" type="text" readOnly value={mcpUrl} className="min-w-0 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 font-13-reg text-white sm:flex-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight" />
            <button type="button" className={`${buttonClass} self-start sm:self-auto`} onClick={() => { void copyUrl() }}>MCP URL 복사</button>
          </div>
          {copyState === 'copied' ? <p role="status" className="text-highlight">MCP URL을 복사했습니다.</p> : null}
          {copyState === 'failed' ? <p role="alert" className="text-red-300">복사하지 못했습니다. 위 URL을 선택해 직접 복사해 주세요.</p> : null}
        </div>
        <ol className="list-decimal space-y-2 pl-5">
          <li>사용할 AI 앱에서 사용자 지정 MCP 연결을 추가하고 위 URL을 입력하세요. OAuth 자동 등록을 선택하거나 앱이 자동으로 감지한 설정으로 진행하세요.</li>
          <li>Claude에 로그인 방식이 표시되면 “지금 로그인”과 “자동으로 등록”을 선택하세요. 연결 과정에서 부캐 계정으로 로그인하고, 요청 권한을 확인한 뒤 동의하세요.</li>
          <li>연결 후 AI 앱에서 부캐 기능을 요청하세요. 허용한 권한에 따라 사용할 수 있는 기능이 다릅니다.</li>
        </ol>
        <p>앱 요금제·계정에 따라 사용자 지정 연결 지원 여부가 다릅니다. 앱의 기능 지원과 부캐 연결 성공은 별개이며, 실제 앱 연동은 아직 검증 전입니다. <a href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" target="_blank" rel="noopener noreferrer" className="text-highlight underline underline-offset-2">Claude 공식 연결 안내</a></p>
        <p>같은 앱도 등록마다 별도 연결로 표시될 수 있습니다. 연결일을 확인해 해제할 연결을 선택하세요. 이 목록은 외부 앱의 계정을 식별하지 않습니다.</p>
        <p>접근을 중단하려면 아래 연결 목록에서 해제하세요. 다시 연결하려면 AI 앱에서 연결을 제거한 뒤 위 URL로 추가하고 로그인·동의를 다시 진행하세요.</p>
      </div>
      {notice ? <p role="status" className="font-13-reg text-highlight">{notice}</p> : null}
      {loadError ? (
        <div role="alert" className="space-y-3 font-13-reg">
          <p>연결된 앱을 불러오지 못했습니다.</p>
          <button type="button" className={buttonClass} onClick={retry}>다시 시도</button>
        </div>
      ) : connections === null ? <p role="status" className="font-13-reg text-white/55">연결된 앱 불러오는 중…</p> : null}
      {connections?.length === 0 ? <p className="font-13-reg text-white/55">연결된 앱이 없습니다.</p> : null}
      <ul className="space-y-3">
        {connections?.map((connection) => (
          <li key={connection.id} className="space-y-3 rounded-xl border border-white/10 p-4">
            <h4 className="font-15-md break-words">{connection.clientName}</h4>
            <p className="font-12-reg text-white/55">연결일 {new Date(connection.connectedAt).toLocaleString('ko-KR')}</p>
            <ul aria-label="허용한 권한" className="font-13-reg text-white/70">
              {connection.scopes.map((scope) => <li key={scope}>{scope === 'reference:read' ? '레퍼런스 조회' : scope === 'reference:create' ? '레퍼런스 분석 접수' : '추가 접근 권한'}</li>)}
            </ul>
            {confirmId === connection.id ? (
              <div className="space-y-3">
                <p id={`revoke-${connection.id}`} className="font-13-reg text-white/70">선택한 연결만 해제합니다. 같은 앱의 다른 연결과 다른 앱의 연결은 유지됩니다. 기존에 전달된 결과는 회수되지 않습니다.</p>
                {revokeError ? <p role="alert" className="font-13-reg text-red-300">연결 해제에 실패했습니다. 다시 시도해 주세요.</p> : null}
                <div className="flex gap-2">
                  <button ref={cancelRef} type="button" disabled={revoking} className={buttonClass} onClick={() => { setConfirmId(null); setRevokeError(false) }}>취소</button>
                  <button type="button" disabled={revoking} aria-describedby={`revoke-${connection.id}`} className={buttonClass} onClick={() => { void revoke(connection.id) }}>{revoking ? '해제 중…' : '연결 해제 확인'}</button>
                </div>
              </div>
            ) : <button ref={(element) => { triggerRefs.current[connection.id] = element }} type="button" disabled={revoking} aria-label={`${connection.clientName} 연결 해제`} className={buttonClass} onClick={() => { setConfirmId(connection.id); setRevokeError(false); setNotice('') }}>연결 해제</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
