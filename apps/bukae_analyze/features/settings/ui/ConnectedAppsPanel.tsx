'use client'

import { ArrowUpRight, Copy, Link as LinkIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { McpConnection } from '@/lib/types/domain/mcpConnections'
import { getMcpConnections, revokeMcpConnection } from '@/lib/services/mcpConnections'

const buttonClass = 'rounded-lg border border-white/15 px-3 py-2 font-14-md text-white/80 hover:bg-white/10 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight'
const mcpUrl = 'https://mcp.bukae.co.kr/mcp'

// Match only registered platform names; arbitrary client labels must remain identifiable.
function appDisplay(clientName: string) {
  if (clientName === 'ChatGPT' || clientName === 'ChatGPT (dynamic registration)') return { name: 'ChatGPT', platform: 'chatgpt' }
  if (clientName === 'Claude' || clientName === 'Claude (dynamic registration)') return { name: 'Claude', platform: 'claude' }
  return { name: clientName, platform: 'generic' }
}

function scopeLabel(scope: string) {
  if (scope === 'reference:read') return '레퍼런스 조회'
  if (scope === 'reference:create') return '새 영상 분석'
  return `추가 접근 권한 (${scope})`
}

function connectionGuideUrl(value: string | undefined) {
  if (!value?.trim()) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

export function ConnectedAppsPanel() {
  const guideUrl = connectionGuideUrl(process.env.NEXT_PUBLIC_MCP_CONNECTION_GUIDE_URL)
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
        <h3 ref={headingRef} tabIndex={-1} id="connected-apps-title" className="text-xl font-medium">연결된 앱</h3>
        <p className="mt-2 font-14-rg text-white/55">ChatGPT·Claude에서도 부캐를 사용해 보세요.</p>
      </div>
      <div className="space-y-4 rounded-xl border border-white/10 p-4 sm:p-5 font-14-rg text-white/70">
        <div>
          <h4 className="font-16-md text-white">AI 앱과 부캐 연결하기</h4>
          <p className="mt-2 leading-relaxed">저장한 레퍼런스를 찾아보고,<br />새로운 영상의 분석도 요청할 수 있어요.</p>
        </div>
        <div className="space-y-2">
          <label htmlFor="mcp-server-url" className="block font-12-rg text-white/60">연결 주소</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="mcp-server-url" type="text" readOnly value={mcpUrl} className="min-w-0 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 font-14-rg text-white sm:flex-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight" />
            <button type="button" className={`${buttonClass} inline-flex items-center justify-center gap-1.5 whitespace-nowrap`} onClick={() => { void copyUrl() }}><Copy size={14} aria-hidden="true" />주소 복사</button>
          </div>
          {copyState === 'copied' ? <p role="status" className="font-12-rg text-highlight">연결 주소를 복사했습니다.</p> : null}
          {copyState === 'failed' ? <p role="alert" className="font-12-rg text-red-300">복사하지 못했습니다. 위 주소를 선택해 직접 복사해 주세요.</p> : null}
        </div>
        <div className="space-y-2 border-t border-white/10 pt-4">
          <p className="font-12-rg text-white/60">처음 연결하시나요? 사진으로 따라 해 보세요.</p>
          {guideUrl ? <a href={guideUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-highlight hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight">연결 방법 보기<ArrowUpRight size={14} aria-hidden="true" /></a> : <button type="button" disabled className="font-14-rg text-white/50">연결 안내 준비 중</button>}
        </div>
      </div>
      <h4 className="font-14-md">현재 연결된 앱{connections ? <span className="ml-1.5 text-white/50">{connections.length}</span> : null}</h4>
      {notice ? <p role="status" className="font-14-rg text-highlight">{notice}</p> : null}
      {loadError ? (
        <div role="alert" className="space-y-3 font-14-rg">
          <p>연결된 앱을 불러오지 못했습니다.</p>
          <button type="button" className={buttonClass} onClick={retry}>다시 시도</button>
        </div>
      ) : connections === null ? <p role="status" className="font-14-rg text-white/55">연결된 앱 불러오는 중…</p> : null}
      {connections?.length === 0 ? <p className="font-14-rg text-white/55">연결된 앱이 없습니다.</p> : null}
      <ul className="space-y-3">
        {connections?.map((connection) => {
          const app = appDisplay(connection.clientName)
          return (
            <li key={connection.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between gap-3">
                <h4 className="flex min-w-0 items-center gap-2.5 font-16-md break-words">
                  <span data-platform={app.platform} aria-hidden="true" className="h-6 w-6 shrink-0">
                    {app.platform === 'generic' ? <LinkIcon size={24} className="text-white/60" /> : <span className="block h-6 w-6" style={{ backgroundColor: app.platform === 'claude' ? '#d97757' : '#fff', mask: `url(/icons/connected-apps/${app.platform}.svg) center / contain no-repeat`, WebkitMask: `url(/icons/connected-apps/${app.platform}.svg) center / contain no-repeat` }} />}
                  </span>
                  <span className="min-w-0 break-words">{app.name}</span>
                </h4>
                <span className="inline-flex shrink-0 items-center gap-1 font-12-rg text-highlight"><span aria-hidden="true" className="h-1 w-1 rounded-full bg-highlight" />연결됨</span>
              </div>
              <p className="mt-1.5 mb-3.5 font-12-rg text-white/50"><time dateTime={connection.connectedAt}>{new Date(connection.connectedAt).toLocaleString('ko-KR', { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</time> 연결</p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ul aria-label="허용한 권한" className="flex min-w-0 max-w-full flex-wrap gap-x-3 gap-y-1 font-14-rg text-white/70">
                  {connection.scopes.map((scope) => <li key={scope} className="min-w-0 max-w-full break-words">{scopeLabel(scope)}</li>)}
                </ul>
                {confirmId !== connection.id ? <button ref={(element) => { triggerRefs.current[connection.id] = element }} type="button" disabled={revoking} aria-label={`${app.name} 연결 해제`} className={`${buttonClass} font-12-rg`} onClick={() => { setConfirmId(connection.id); setRevokeError(false); setNotice('') }}>연결 해제</button> : null}
              </div>
              {confirmId === connection.id ? (
                <div className="mt-3.5 space-y-3 border-t border-white/10 pt-3.5">
                  <p id={`revoke-${connection.id}`} className="break-words font-14-rg text-white/70">{app.name}에서 부캐를 더 이상 이용할 수 없어요. 이미 전달된 결과는 삭제되지 않아요.</p>
                  {revokeError ? <p role="alert" className="font-14-rg text-red-300">연결 해제에 실패했습니다. 다시 시도해 주세요.</p> : null}
                  <div className="flex gap-2">
                    <button ref={cancelRef} type="button" disabled={revoking} className={buttonClass} onClick={() => { setConfirmId(null); setRevokeError(false) }}>취소</button>
                    <button type="button" disabled={revoking} aria-describedby={`revoke-${connection.id}`} className={buttonClass} onClick={() => { void revoke(connection.id) }}>{revoking ? '해제 중…' : '연결 해제 확인'}</button>
                  </div>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
