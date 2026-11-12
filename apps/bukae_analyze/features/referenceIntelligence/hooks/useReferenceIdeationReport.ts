'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import type { MembershipState } from '@/lib/types/domain/plan'
import { getReferenceIdeation, recordReferenceIdeationArtifactUse } from '@/lib/services/referenceIdeation'
import { getReferenceIdeationPromptSources } from '@/lib/services/referenceIdeationPrompt'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import { resolveAppError } from '@/lib/errors/appError'
import { useAuthStore } from '@/store/useAuthStore'
import { buildReferenceIdeationReport, type ReferenceIdeationReportData } from '../lib/referenceIdeationReport'
import { getReferenceIdeationArtifactErrorMessage } from '../lib/referenceIdeationArtifactError'

type Phase = 'idle' | 'preparing' | 'confirm' | 'using' | 'generating' | 'ready' | 'error'
type State = { identity: string; phase: Phase; objectUrl: string | null; error: string | null; planRequired: boolean; planTitle: string | null; retryStep: 'prepare' | 'use' | 'generate' }
const emptyState: Omit<State, 'identity'> = { phase: 'idle', objectUrl: null, error: null, planRequired: false, planTitle: null, retryStep: 'prepare' }

export function useReferenceIdeationReport(ideation: ReferenceIdeation, onResourceRefresh: () => Promise<ReferenceIdeation | null>, membershipState: MembershipState | null = null) {
  const queryClient = useQueryClient()
  const owner = useAuthStore((state) => state.user?.id ?? null)
  const id = ideation.referenceIdeationId
  const identity = JSON.stringify([owner, id])
  const [state, setState] = useState<State>({ identity, ...emptyState })
  const epochRef = useRef(0)
  const busyRef = useRef(false)
  const actionKeyRef = useRef<string | null>(null)
  const preparedRef = useRef<ReferenceIdeationReportData | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const visible = state.identity === identity && owner ? state : { identity, ...emptyState }
  const releaseUrl = useCallback(() => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    objectUrlRef.current = null
  }, [])

  useEffect(() => () => {
    epochRef.current += 1
    busyRef.current = false
    actionKeyRef.current = null
    preparedRef.current = null
    releaseUrl()
  }, [identity, releaseUrl])

  function isCurrent(epoch: number): boolean {
    return epoch === epochRef.current && Boolean(owner) && useAuthStore.getState().user?.id === owner
  }

  async function generate(epoch: number, data: ReferenceIdeationReportData) {
    if (!isCurrent(epoch)) return
    setState({ identity, ...emptyState, phase: 'generating' })
    try {
      const { createReferenceIdeationReportBlob } = await import('../lib/referenceIdeationReportPdf')
      const blob = await createReferenceIdeationReportBlob(data)
      if (!isCurrent(epoch)) return
      if (!blob.size || blob.type !== 'application/pdf') throw new Error('Invalid PDF')
      releaseUrl()
      const objectUrl = URL.createObjectURL(blob)
      objectUrlRef.current = objectUrl
      setState({ identity, ...emptyState, phase: 'ready', objectUrl })
      actionKeyRef.current = null
      try { window.open(objectUrl, '_blank', 'noopener,noreferrer') } catch { /* Explicit links remain available. */ }
    } catch {
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', retryStep: 'generate', error: 'PDF를 만들지 못했습니다. 새로고침 후 다시 시도해주세요.' })
    }
  }

  async function recordAndGenerate(epoch: number) {
    setState({ identity, ...emptyState, phase: 'using' })
    const key = actionKeyRef.current ?? crypto.randomUUID()
    actionKeyRef.current = key
    const result = await recordReferenceIdeationArtifactUse(id, 'REPORT', key)
    if (result.commonAnalysisId !== id || result.artifactType !== 'REPORT' || !result.allowed) throw new Error('Artifact use was not allowed')
    const [, latest] = await Promise.all([invalidateUserPlan(queryClient), onResourceRefresh()])
    const resource = latest ?? await getReferenceIdeation(id)
    if (resource.status !== 'COMPLETED' || !resource.result || !resource.reportAvailable) throw new Error('Unavailable ideation report')
    const sources = await getReferenceIdeationPromptSources(resource)
    if (!isCurrent(epoch)) return
    const data = buildReferenceIdeationReport(resource, sources)
    preparedRef.current = data
    await generate(epoch, data)
  }

  async function start() {
    if (!owner || busyRef.current) return
    busyRef.current = true
    const epoch = ++epochRef.current
    actionKeyRef.current ??= crypto.randomUUID()
    releaseUrl()
    setState({ identity, ...emptyState, phase: 'preparing' })
    try {
      const latest = await getReferenceIdeation(id)
      if (!isCurrent(epoch)) return
      if (latest.status !== 'COMPLETED' || !latest.result) throw new Error('Unavailable ideation')
      if (!latest.reportAvailable) {
        if (membershipState === 'RECOVERY_PENDING') setState({ identity, ...emptyState, phase: 'error', error: '요금제 상태를 확인하고 있습니다. 결제 처리가 끝난 뒤 다시 시도해 주세요.' })
        else setState({ identity, ...emptyState, phase: 'error', planRequired: true, planTitle: 'Pro 구독이 필요한 기능이에요', error: 'Pro 구독이 필요한 기능입니다.' })
      }
      else await recordAndGenerate(epoch)
    } catch (error) {
      const resolved = resolveAppError(error, 'unknown')
      const kind = resolved.kind
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', retryStep: actionKeyRef.current ? 'use' : 'prepare', planRequired: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind), planTitle: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind) ? resolved.title : null, error: getReferenceIdeationArtifactErrorMessage(error, true, 'REPORT') })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function confirm() {
    if (!owner || busyRef.current || (visible.phase !== 'confirm' && !(visible.phase === 'error' && visible.retryStep === 'use'))) return
    busyRef.current = true
    const epoch = epochRef.current
    try { await recordAndGenerate(epoch) } catch (error) {
      const resolved = resolveAppError(error, 'unknown')
      const kind = resolved.kind
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', retryStep: 'use', planRequired: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind), planTitle: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind) ? resolved.title : null, error: getReferenceIdeationArtifactErrorMessage(error, false, 'REPORT') })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function retry() {
    if (visible.retryStep === 'use') return confirm()
    if (visible.retryStep === 'prepare') return start()
    if (preparedRef.current) await generate(epochRef.current, preparedRef.current)
  }

  const close = useCallback(() => {
    if (state.identity === identity && ['using', 'generating'].includes(state.phase)) return
    epochRef.current += 1
    busyRef.current = false
    actionKeyRef.current = null
    preparedRef.current = null
    releaseUrl()
    setState({ identity, ...emptyState })
  }, [identity, releaseUrl, state.identity, state.phase])

  return { ...visible, filename: `reference-ideation-${id}.pdf`, start, confirm, retry, close }
}
