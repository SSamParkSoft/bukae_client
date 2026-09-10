'use client'

import { useEffect, useRef, useState } from 'react'
import type { createEmbedLoadQueue } from '../lib/embedLoadQueue'

type EmbedFrame = { url: string; complete: () => void; fail: () => void }
type EmbedStatus = 'idle' | 'queued' | 'loading' | 'ready' | 'failed' | 'unavailable'
type EmbedState = { url: string | null; status: EmbedStatus; frame: EmbedFrame | null }

export function useViewportEmbed(embedUrl: string | null, loadQueue: ReturnType<typeof createEmbedLoadQueue>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<EmbedState>({ url: embedUrl, status: 'idle', frame: null })

  useEffect(() => {
    const container = containerRef.current
    if (!container || !embedUrl) return

    let disposed = false
    let nearby = false
    let cancelQueued: (() => void) | undefined
    let finishLoading: (() => void) | undefined
    const release = () => {
      finishLoading?.()
      finishLoading = undefined
      cancelQueued?.()
      cancelQueued = undefined
    }
    const updateVisibility = (isNearby: boolean) => {
      if (disposed || nearby === isNearby) return
      nearby = isNearby
      if (!nearby) {
        setState({ url: embedUrl, status: 'idle', frame: null })
        release()
        return
      }

      setState({ url: embedUrl, status: 'queued', frame: null })
      cancelQueued = loadQueue.enqueue((finish) => {
        let settled = false
        let timeout = 0
        const complete = () => {
          if (settled) return
          settled = true
          window.clearTimeout(timeout)
          finish()
        }
        const fail = () => {
          if (settled) return
          setState({ url: embedUrl, status: 'failed', frame: null })
          complete()
        }
        const frame: EmbedFrame = {
          url: embedUrl,
          complete: () => {
            if (settled) return
            setState({ url: embedUrl, status: 'ready', frame })
            complete()
          },
          fail,
        }
        finishLoading = complete
        // A stalled third-party player must not block every queued card.
        timeout = window.setTimeout(fail, 15000)
        setState({ url: embedUrl, status: 'loading', frame })
      })
    }

    if (typeof IntersectionObserver === 'undefined') {
      updateVisibility(true)
      return () => { disposed = true; release() }
    }
    const observer = new IntersectionObserver((entries) => {
      updateVisibility(entries[entries.length - 1]?.isIntersecting === true)
    }, { root: container.closest('[data-embed-scroll-root], main'), rootMargin: '200px 0px' })
    observer.observe(container)
    return () => {
      disposed = true
      observer.disconnect()
      release()
    }
  }, [embedUrl, loadQueue])

  const status: EmbedStatus = !embedUrl ? 'unavailable' : state.url === embedUrl ? state.status : 'idle'
  return { containerRef, frame: state.url === embedUrl ? state.frame : null, status }
}
