'use client'

import { useEffect, useRef, useState } from 'react'
import type { McpConnection } from '@/lib/types/domain/mcpConnections'
import { getMcpConnections, revokeMcpConnection } from '@/lib/services/mcpConnections'

const buttonClass = 'rounded-lg border border-white/15 px-3 py-2 font-13-md text-white/80 hover:bg-white/10 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight'

export function ConnectedAppsPanel() {
  const [connections, setConnections] = useState<McpConnection[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [reload, setReload] = useState(0)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [revokeError, setRevokeError] = useState(false)
  const [notice, setNotice] = useState('')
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
            <p className="font-12-reg text-white/55">연결일 {new Date(connection.connectedAt).toLocaleDateString('ko-KR')}</p>
            <ul aria-label="허용한 권한" className="font-13-reg text-white/70">
              {connection.scopes.map((scope) => <li key={scope}>{scope === 'reference:read' ? '레퍼런스 조회' : '추가 접근 권한'}</li>)}
            </ul>
            {confirmId === connection.id ? (
              <div className="space-y-3">
                <p id={`revoke-${connection.id}`} className="font-13-reg text-white/70">연결을 해제하면 이 앱에서 부캐에 접근할 수 없습니다. 기존에 전달된 결과는 회수되지 않습니다.</p>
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
