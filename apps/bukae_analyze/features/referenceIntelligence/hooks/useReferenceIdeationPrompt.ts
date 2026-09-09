'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { isReferenceIdeationArtifactUnlockEnabled } from '@/lib/config/referenceIdeationArtifacts'
import { getReferenceIdeation, unlockReferenceIdeationArtifact } from '@/lib/services/referenceIdeation'
import { getReferenceIdeationPromptSources } from '@/lib/services/referenceIdeationPrompt'
import { invalidateCreditCaches } from '@/lib/services/creditQuery'
import { useAuthStore } from '@/store/useAuthStore'
import { buildReferenceIdeationPrompt } from '../lib/referenceIdeationPrompt'
import { copyPromptText } from '../lib/prompt'
import { getReferenceIdeationArtifactErrorMessage } from '../lib/referenceIdeationArtifactError'

type Phase = 'idle' | 'preparing' | 'confirm' | 'unlocking' | 'ready' | 'error'
type Entitlements = Pick<ReferenceIdeation, 'referenceIdeationId' | 'promptUnlocked' | 'reportUnlocked'>
type State = {
  identity: string
  phase: Phase
  promptText: string | null
  error: string | null
  retryStep: 'prepare' | 'unlock'
  copied: boolean
  copyError: string | null
}

const emptyState: Omit<State, 'identity'> = { phase: 'idle', promptText: null, error: null, retryStep: 'prepare', copied: false, copyError: null }

function getPromptPurchaseKey(identity: string): string | null {
  // Persist only the request key, never prompt content or entitlement claims.
  // Same-tab navigation/reload must not turn an uncertain request into a new one.
  try {
    const scope = `bukae_analyze:ideation-artifact:${identity}:PROMPT`
    const existing = window.sessionStorage.getItem(scope)
    if (existing !== null) return existing.trim() === existing && existing.length > 0 && existing.length <= 128 ? existing : null
    const key = crypto.randomUUID()
    window.sessionStorage.setItem(scope, key)
    return key
  } catch {
    return null
  }
}

export function useReferenceIdeationPrompt(
  ideation: ReferenceIdeation,
  onEntitlements: (entitlement: Entitlements) => void,
  enabled = isReferenceIdeationArtifactUnlockEnabled(),
) {
  const queryClient = useQueryClient()
  const owner = useAuthStore((state) => state.user?.id ?? null)
  const id = ideation.referenceIdeationId
  const identity = JSON.stringify([owner, id])
  const [state, setState] = useState<State>({ identity, ...emptyState })
  const epochRef = useRef(0)
  const busyRef = useRef(false)
  const preparedRef = useRef<{ identity: string; prompt: string } | null>(null)
  const visible = state.identity === identity && owner ? state : { identity, ...emptyState }

  useEffect(() => () => {
    epochRef.current += 1
    busyRef.current = false
    preparedRef.current = null
  }, [identity])

  function isCurrent(epoch: number): boolean {
    return epoch === epochRef.current && Boolean(owner) && useAuthStore.getState().user?.id === owner
  }

  async function start() {
    if (!owner || busyRef.current || (!enabled && !ideation.promptUnlocked)) return
    busyRef.current = true
    const epoch = ++epochRef.current
    preparedRef.current = null
    setState({ identity, ...emptyState, phase: 'preparing' })
    try {
      const latest = await getReferenceIdeation(id)
      if (!isCurrent(epoch)) return
      if (latest.referenceIdeationId !== id || latest.status !== 'COMPLETED' || !latest.result) throw new Error('Unavailable ideation')
      onEntitlements(latest)
      if (latest.promptUnlocked) void invalidateCreditCaches(queryClient).catch(() => {})
      const sources = await getReferenceIdeationPromptSources(latest)
      if (!isCurrent(epoch)) return
      const prompt = buildReferenceIdeationPrompt(latest, sources)
      if (!prompt.trim()) throw new Error('Empty prompt')
      preparedRef.current = { identity, prompt }
      if (latest.promptUnlocked) {
        setState({ identity, ...emptyState, phase: 'ready', promptText: prompt })
      } else if (enabled) {
        setState({ identity, ...emptyState, phase: 'confirm' })
      } else {
        setState({ identity, ...emptyState, phase: 'error', error: '프롬프트 구매 기능을 준비 중입니다.' })
      }
    } catch (error) {
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', error: getReferenceIdeationArtifactErrorMessage(error, true) })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function confirm() {
    const prepared = preparedRef.current
    if (!owner || !enabled || busyRef.current || prepared?.identity !== identity || (visible.phase !== 'confirm' && !(visible.phase === 'error' && visible.retryStep === 'unlock'))) return
    busyRef.current = true
    const epoch = epochRef.current
    setState({ identity, ...emptyState, phase: 'unlocking' })
    try {
      const key = getPromptPurchaseKey(identity)
      if (!key) {
        setState({ identity, ...emptyState, phase: 'error', retryStep: 'unlock', error: '안전한 구매를 위해 브라우저 저장공간을 허용한 뒤 다시 시도해주세요. 구매 요청은 전송되지 않았습니다.' })
        return
      }
      const entitlement = await unlockReferenceIdeationArtifact(id, 'PROMPT', key)
      if (entitlement.referenceIdeationId !== id || entitlement.artifactType !== 'PROMPT' || !entitlement.unlocked || !entitlement.promptUnlocked) throw new Error('Unlock response did not grant the requested artifact')
      if (useAuthStore.getState().user?.id === owner) void invalidateCreditCaches(queryClient).catch(() => {})
      if (!isCurrent(epoch)) return
      onEntitlements(entitlement)
      setState({ identity, ...emptyState, phase: 'ready', promptText: prepared.prompt })
    } catch (error) {
      if (isCurrent(epoch)) setState({ identity, ...emptyState, phase: 'error', retryStep: 'unlock', error: getReferenceIdeationArtifactErrorMessage(error, false) })
    } finally {
      if (isCurrent(epoch)) busyRef.current = false
    }
  }

  async function copy() {
    if (visible.phase !== 'ready' || !visible.promptText) return
    const epoch = epochRef.current
    const copied = await copyPromptText(visible.promptText).catch(() => false)
    if (!isCurrent(epoch)) return
    setState((current) => current.identity === identity && current.phase === 'ready'
      ? { ...current, copied, copyError: copied ? null : '복사하지 못했습니다. 프롬프트를 직접 선택해 복사해주세요.' }
      : current)
  }

  const close = useCallback(() => {
    if (state.identity === identity && state.phase === 'unlocking') return
    epochRef.current += 1
    busyRef.current = false
    preparedRef.current = null
    setState({ identity, ...emptyState })
  }, [identity, state.identity, state.phase])

  return { ...visible, enabled, start, confirm, copy, close, retry: visible.retryStep === 'unlock' ? confirm : start }
}
