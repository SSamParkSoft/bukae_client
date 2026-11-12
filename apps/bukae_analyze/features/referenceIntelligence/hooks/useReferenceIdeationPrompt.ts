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
import { buildReferenceIdeationPrompt } from '../lib/referenceIdeationPrompt'
import { copyPromptText } from '../lib/prompt'
import { getReferenceIdeationArtifactErrorMessage } from '../lib/referenceIdeationArtifactError'

type Phase = 'idle' | 'preparing' | 'confirm' | 'using' | 'ready' | 'error'
type State = { identity: string; phase: Phase; promptText: string | null; error: string | null; planRequired: boolean; planTitle: string | null; retryStep: 'prepare' | 'use'; copied: boolean; copyError: string | null }
const emptyState: Omit<State, 'identity'> = { phase: 'idle', promptText: null, error: null, planRequired: false, planTitle: null, retryStep: 'prepare', copied: false, copyError: null }

export function useReferenceIdeationPrompt(ideation: ReferenceIdeation, onResourceRefresh: () => Promise<ReferenceIdeation | null>, membershipState: MembershipState | null = null) {
  const queryClient = useQueryClient()
  const owner = useAuthStore((state) => state.user?.id ?? null)
  const id = ideation.referenceIdeationId
  const identity = JSON.stringify([owner, id])
  const [state, setState] = useState<State>({ identity, ...emptyState })
  const epochRef = useRef(0)
  const busyRef = useRef(false)
  const actionKeyRef = useRef<string | null>(null)
  const visible = state.identity === identity && owner ? state : { identity, ...emptyState }

  useEffect(() => () => {
    epochRef.current += 1
    busyRef.current = false
    actionKeyRef.current = null
  }, [identity])

  function isCurrent(epoch: number): boolean {
    return epoch === epochRef.current && Boolean(owner) && useAuthStore.getState().user?.id === owner
  }

  async function prepare(epoch: number) {
    const latest = await getReferenceIdeation(id)
    if (!isCurrent(epoch)) return
    if (latest.status !== 'COMPLETED' || !latest.result || !latest.promptAvailable) throw new Error('Unavailable ideation prompt')
    const sources = await getReferenceIdeationPromptSources(latest)
    if (!isCurrent(epoch)) return
    const prompt = buildReferenceIdeationPrompt(latest, sources)
    if (!prompt.trim()) throw new Error('Empty prompt')
    setState({ identity, ...emptyState, phase: 'ready', promptText: prompt })
  }

  async function start() {
    if (!owner || busyRef.current) return
    busyRef.current = true
    const epoch = ++epochRef.current
    setState({ identity, ...emptyState, phase: 'preparing' })
    try {
      const latest = await getReferenceIdeation(id)
      if (!isCurrent(epoch)) return
      if (latest.status !== 'COMPLETED' || !latest.result) throw new Error('Unavailable ideation')
      if (!latest.promptAvailable) setState({ identity, ...emptyState, phase: 'error', planRequired: membershipState !== 'RECOVERY_PENDING', planTitle: membershipState !== 'RECOVERY_PENDING' ? 'Pro 구독이 필요한 기능이에요' : null, error: membershipState === 'RECOVERY_PENDING' ? '요금제 상태를 확인하고 있습니다. 결제 처리가 끝난 뒤 다시 시도해 주세요.' : 'Pro 구독이 필요한 기능입니다.' })
      else await prepare(epoch)
    } catch (error) {
      const resolved = resolveAppError(error, 'unknown')
      const kind = resolved.kind
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', planRequired: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind), planTitle: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind) ? resolved.title : null, error: getReferenceIdeationArtifactErrorMessage(error, true) })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function confirm() {
    return
  }

  async function copy() {
    if (!owner || busyRef.current || !visible.promptText || (visible.phase !== 'ready' && !(visible.phase === 'error' && visible.retryStep === 'use'))) return
    busyRef.current = true
    const epoch = epochRef.current
    const promptText = visible.promptText
    const key = actionKeyRef.current ?? crypto.randomUUID()
    actionKeyRef.current = key
    setState((current) => current.identity === identity ? { ...current, phase: 'using', copyError: null } : current)
    try {
      const result = await recordReferenceIdeationArtifactUse(id, 'PROMPT', key)
      if (result.commonAnalysisId !== id || result.artifactType !== 'PROMPT' || !result.allowed) throw new Error('Artifact use was not allowed')
      await Promise.all([invalidateUserPlan(queryClient), onResourceRefresh()])
      const copied = await copyPromptText(promptText).catch(() => false)
      if (!isCurrent(epoch)) return
      if (copied) actionKeyRef.current = null
      setState({ identity, ...emptyState, phase: 'ready', promptText, copied, copyError: copied ? null : '복사하지 못했습니다. 프롬프트를 직접 선택해 복사해주세요.' })
    } catch (error) {
      const resolved = resolveAppError(error, 'unknown')
      const kind = resolved.kind
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', promptText, retryStep: 'use', planRequired: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind), planTitle: ['beta_trial_exhausted', 'pro_subscription_required'].includes(kind) ? resolved.title : null, error: getReferenceIdeationArtifactErrorMessage(error, false) })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  const close = useCallback(() => {
    if (state.identity === identity && state.phase === 'using') return
    epochRef.current += 1
    busyRef.current = false
    actionKeyRef.current = null
    setState({ identity, ...emptyState })
  }, [identity, state.identity, state.phase])

  function closeAgentPicker() {
    setState((current) => current.identity === identity && current.phase === 'ready' ? { ...current, copied: false } : current)
  }

  return { ...visible, start, confirm, copy, closeAgentPicker, close, retry: visible.retryStep === 'use' ? copy : start }
}
