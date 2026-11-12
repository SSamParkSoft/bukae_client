'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/** A manual GET retry resumes the same polling owner; stale reads never install another timer. */
export function useResultPolling<T>(identity: string | null, fetchResult: () => Promise<T>, inProgress: (result: T) => boolean) {
  const [state, setState] = useState<{ identity: string | null; data: T | null; error: unknown }>({ identity, data: null, error: null })
  const generation = useRef(0)
  const sequence = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const refresh = useCallback(async function load(): Promise<T | null> {
    if (!identity) return null
    if (timer.current) clearTimeout(timer.current)
    const attempt = generation.current
    const read = ++sequence.current
    const current = () => generation.current === attempt && sequence.current === read
    try {
      const data = await fetchResult()
      if (!current()) return null
      setState({ identity, data, error: null })
      if (inProgress(data)) timer.current = setTimeout(() => { void load() }, 2500)
      return data
    } catch (error) {
      if (current()) setState((previous) => ({ identity, data: previous.identity === identity ? previous.data : null, error }))
      return null
    }
  }, [identity, fetchResult, inProgress])

  useEffect(() => {
    generation.current += 1
    void refresh()
    return () => {
      generation.current += 1
      if (timer.current) clearTimeout(timer.current)
    }
  }, [refresh])

  const visible = state.identity === identity ? state : null
  return { status: visible?.data ?? null, error: visible?.error ?? null, refresh }
}
