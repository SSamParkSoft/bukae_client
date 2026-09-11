'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { getReferenceIdeation, unlockReferenceIdeationArtifact } from '@/lib/services/referenceIdeation'
import { getReferenceIdeationPromptSources } from '@/lib/services/referenceIdeationPrompt'
import { invalidateCreditCaches } from '@/lib/services/creditQuery'
import { resolveAppError } from '@/lib/errors/appError'
import { useAuthStore } from '@/store/useAuthStore'
import { buildReferenceIdeationReport, type ReferenceIdeationReportData } from '../lib/referenceIdeationReport'
import { getReferenceIdeationPurchaseKey } from '../lib/referenceIdeationPurchaseKey'
import { getReferenceIdeationArtifactErrorMessage } from '../lib/referenceIdeationArtifactError'

type Phase = 'idle' | 'preparing' | 'confirm' | 'unlocking' | 'generating' | 'ready' | 'error'
type Entitlements = Pick<ReferenceIdeation, 'referenceIdeationId' | 'promptUnlocked' | 'reportUnlocked'>
type State = {
  identity: string
  phase: Phase
  objectUrl: string | null
  error: string | null
  insufficientCredit: boolean
  retryStep: 'prepare' | 'unlock' | 'generate'
}
const emptyState: Omit<State, 'identity'> = { phase: 'idle', objectUrl: null, error: null, insufficientCredit: false, retryStep: 'prepare' }

export function useReferenceIdeationReport(ideation: ReferenceIdeation, onEntitlements: (entitlements: Entitlements) => void) {
  const queryClient = useQueryClient()
  const owner = useAuthStore((state) => state.user?.id ?? null)
  const id = ideation.referenceIdeationId
  const identity = JSON.stringify([owner, id])
  const [state, setState] = useState<State>({ identity, ...emptyState })
  const epochRef = useRef(0)
  const busyRef = useRef(false)
  const preparedRef = useRef<{ identity: string; data: ReferenceIdeationReportData } | null>(null)
  const grantedRef = useRef<string | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const visible = state.identity === identity && owner ? state : { identity, ...emptyState }

  const releaseUrl = useCallback(() => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    objectUrlRef.current = null
  }, [])

  useEffect(() => () => {
    epochRef.current += 1
    busyRef.current = false
    preparedRef.current = null
    grantedRef.current = null
    releaseUrl()
  }, [identity, releaseUrl])

  function isCurrent(epoch: number): boolean {
    return epoch === epochRef.current && Boolean(owner) && useAuthStore.getState().user?.id === owner
  }

  async function generate(epoch: number, data: ReferenceIdeationReportData) {
    if (!isCurrent(epoch) || grantedRef.current !== identity) return
    setState({ identity, ...emptyState, phase: 'generating' })
    try {
      const { createReferenceIdeationReportBlob } = await import('../lib/referenceIdeationReportPdf')
      if (!isCurrent(epoch)) return
      const blob = await createReferenceIdeationReportBlob(data)
      if (!isCurrent(epoch)) return
      if (!blob.size || blob.type !== 'application/pdf') throw new Error('Invalid PDF')
      releaseUrl()
      const objectUrl = URL.createObjectURL(blob)
      objectUrlRef.current = objectUrl
      setState({ identity, ...emptyState, phase: 'ready', objectUrl })
      // A blocked preview must not turn successful generation into a failure.
      try { window.open(objectUrl, '_blank', 'noopener,noreferrer') } catch { /* Explicit links remain available. */ }
    } catch {
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', retryStep: 'generate', error: 'PDF를 만들지 못했습니다. 구매 권한은 유지되며 추가 결제 없이 다시 생성할 수 있습니다. 문제가 계속되면 새로고침 후 PDF를 다시 열어주세요.' })
    }
  }

  async function start() {
    if (!owner || busyRef.current) return
    busyRef.current = true
    const epoch = ++epochRef.current
    preparedRef.current = null
    grantedRef.current = null
    releaseUrl()
    setState({ identity, ...emptyState, phase: 'preparing' })
    try {
      const latest = await getReferenceIdeation(id)
      if (!isCurrent(epoch)) return
      if (latest.referenceIdeationId !== id || latest.status !== 'COMPLETED' || !latest.result) throw new Error('Unavailable ideation')
      onEntitlements(latest)
      if (latest.reportUnlocked) {
        grantedRef.current = identity
        void invalidateCreditCaches(queryClient).catch(() => {})
      }
      const sources = await getReferenceIdeationPromptSources(latest)
      if (!isCurrent(epoch)) return
      const data = buildReferenceIdeationReport(latest, sources)
      preparedRef.current = { identity, data }
      if (latest.reportUnlocked) await generate(epoch, data)
      else setState({ identity, ...emptyState, phase: 'confirm' })
    } catch (error) {
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', insufficientCredit: resolveAppError(error, 'unknown').kind === 'insufficient_credit', error: getReferenceIdeationArtifactErrorMessage(error, true, 'REPORT') })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function confirm() {
    const prepared = preparedRef.current
    if (!owner || busyRef.current || prepared?.identity !== identity || (visible.phase !== 'confirm' && !(visible.phase === 'error' && visible.retryStep === 'unlock'))) return
    busyRef.current = true
    const epoch = epochRef.current
    setState({ identity, ...emptyState, phase: 'unlocking' })
    try {
      const key = getReferenceIdeationPurchaseKey(identity, 'REPORT')
      if (!key) {
        setState({ identity, ...emptyState, phase: 'error', retryStep: 'unlock', error: '안전한 구매를 위해 브라우저 저장공간을 허용한 뒤 다시 시도해주세요. 구매 요청은 전송되지 않았습니다.' })
        return
      }
      const entitlement = await unlockReferenceIdeationArtifact(id, 'REPORT', key)
      if (entitlement.referenceIdeationId !== id || entitlement.artifactType !== 'REPORT' || !entitlement.unlocked || !entitlement.reportUnlocked) throw new Error('Unlock response did not grant the requested artifact')
      if (useAuthStore.getState().user?.id === owner) void invalidateCreditCaches(queryClient).catch(() => {})
      if (!isCurrent(epoch)) return
      grantedRef.current = identity
      onEntitlements(entitlement)
      await generate(epoch, prepared.data)
    } catch (error) {
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', retryStep: 'unlock', insufficientCredit: resolveAppError(error, 'unknown').kind === 'insufficient_credit', error: getReferenceIdeationArtifactErrorMessage(error, false, 'REPORT') })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function retry() {
    if (visible.phase !== 'error') return
    if (visible.retryStep === 'unlock') return confirm()
    if (visible.retryStep === 'prepare') return start()
    const prepared = preparedRef.current
    if (!owner || busyRef.current || prepared?.identity !== identity || grantedRef.current !== identity) return
    busyRef.current = true
    const epoch = epochRef.current
    try { await generate(epoch, prepared.data) } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  const close = useCallback(() => {
    if (state.identity === identity && (state.phase === 'unlocking' || state.phase === 'generating')) return
    epochRef.current += 1
    busyRef.current = false
    preparedRef.current = null
    grantedRef.current = null
    releaseUrl()
    setState({ identity, ...emptyState })
  }, [identity, state.identity, state.phase, releaseUrl])

  return { ...visible, filename: `reference-ideation-${id}.pdf`, start, confirm, retry, close }
}
