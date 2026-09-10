'use client'

import { useEffect, useRef, useState } from 'react'
import type { createEmbedLoadQueue } from '../lib/embedLoadQueue'

type EmbedFrame = { url: string; complete: () => void; fail: () => void }
type EmbedStatus = 'idle' | 'queued' | 'loading' | 'ready' | 'failed' | 'unavailable'
type EmbedState = { url: string | null; status: EmbedStatus; frame: EmbedFrame | null }
type UseViewportEmbedOptions = { retainLoadedOnDesktop?: boolean }

const DESKTOP_EMBED_MEDIA = '(min-width: 1024px) and (hover: hover) and (pointer: fine)'
const NEAR_ROOT_MARGIN = '200px 0px'

export function useViewportEmbed(
  embedUrl: string | null,
  loadQueue: ReturnType<typeof createEmbedLoadQueue>,
  { retainLoadedOnDesktop = false }: UseViewportEmbedOptions = {},
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<EmbedState>({ url: embedUrl, status: 'idle', frame: null })

  useEffect(() => {
    const container = containerRef.current
    if (!container || !embedUrl) return

    let disposed = false
    let nearby = false
    let desktopRetention = false
    let currentFrame: EmbedFrame | null = null
    let frameReady = false
    let retentionWithin = false
    let cancelQueued: (() => void) | undefined
    let finishLoading: (() => void) | undefined
    let nearObserver: IntersectionObserver | undefined
    let retentionObserver: IntersectionObserver | undefined
    const root = container.closest('[data-embed-scroll-root], main')
    const mediaQuery = retainLoadedOnDesktop && typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP_EMBED_MEDIA) : null

    const isDesktopRetentionEnabled = () => retainLoadedOnDesktop && mediaQuery?.matches === true
    const releasePendingLoad = () => {
      finishLoading?.()
      finishLoading = undefined
      cancelQueued?.()
      cancelQueued = undefined
    }
    const clearFrame = () => {
      currentFrame = null
      frameReady = false
      setState({ url: embedUrl, status: 'idle', frame: null })
    }
    const clearFarReadyFrame = () => {
      retentionWithin = false
      if (!nearby && frameReady) clearFrame()
    }
    const updateVisibility = (isNearby: boolean) => {
      if (disposed || nearby === isNearby) return
      nearby = isNearby
      if (nearby) retentionWithin = true
      if (!nearby) {
        releasePendingLoad()
        if (frameReady && desktopRetention && retentionWithin) return
        clearFrame()
        return
      }

      if (frameReady && currentFrame) {
        setState({ url: embedUrl, status: 'ready', frame: currentFrame })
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
          currentFrame = null
          frameReady = false
          setState({ url: embedUrl, status: 'failed', frame: null })
          complete()
        }
        const frame: EmbedFrame = {
          url: embedUrl,
          complete: () => {
            if (settled) return
            currentFrame = frame
            frameReady = true
            setState({ url: embedUrl, status: 'ready', frame })
            complete()
          },
          fail,
        }
        currentFrame = frame
        frameReady = false
        finishLoading = complete
        // A stalled third-party player must not block every queued card.
        timeout = window.setTimeout(fail, 15000)
        setState({ url: embedUrl, status: 'loading', frame })
      })
    }

    const updateDesktopRetention = () => {
      if (disposed) return
      const nextDesktopRetention = isDesktopRetentionEnabled()
      if (desktopRetention === nextDesktopRetention) return
      desktopRetention = nextDesktopRetention
      if (!desktopRetention) clearFarReadyFrame()
      connectRetentionObserver()
    }

    const connectObservers = () => {
      if (disposed) return
      nearObserver?.disconnect()
      const observer = new IntersectionObserver((entries) => {
        if (nearObserver !== observer) return
        updateVisibility(entries[entries.length - 1]?.isIntersecting === true)
      }, { root, rootMargin: NEAR_ROOT_MARGIN })
      nearObserver = observer
      observer.observe(container)
      connectRetentionObserver()
    }

    const connectRetentionObserver = () => {
      retentionObserver?.disconnect()
      retentionObserver = undefined
      if (!desktopRetention) return
      const rootHeight = root && 'clientHeight' in root && typeof root.clientHeight === 'number' && root.clientHeight > 0
        ? root.clientHeight
        : window.innerHeight
      const retentionMargin = `${Math.max(200, rootHeight * 3)}px 0px`
      const observer = new IntersectionObserver((entries) => {
        if (disposed || retentionObserver !== observer) return
        if (entries[entries.length - 1]?.isIntersecting === true) retentionWithin = true
        else clearFarReadyFrame()
      }, { root, rootMargin: retentionMargin })
      retentionObserver = observer
      observer.observe(container)
    }

    desktopRetention = isDesktopRetentionEnabled()

    if (typeof IntersectionObserver === 'undefined') {
      updateVisibility(true)
      return () => { disposed = true; releasePendingLoad() }
    }

    connectObservers()
    const handleViewportChange = () => {
      if (!disposed && desktopRetention) connectRetentionObserver()
    }
    const handleMediaChange = () => {
      if (!disposed) updateDesktopRetention()
    }
    if (retainLoadedOnDesktop) window.addEventListener('resize', handleViewportChange)
    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === 'function') mediaQuery.addEventListener('change', handleMediaChange)
      else mediaQuery.addListener?.(handleMediaChange)
    }
    const resizeObserver = !retainLoadedOnDesktop || typeof ResizeObserver === 'undefined' || !root
      ? undefined
      : new ResizeObserver(handleViewportChange)
    if (resizeObserver && root) resizeObserver.observe(root)

    return () => {
      disposed = true
      nearObserver?.disconnect()
      retentionObserver?.disconnect()
      resizeObserver?.disconnect()
      if (retainLoadedOnDesktop) window.removeEventListener('resize', handleViewportChange)
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') mediaQuery.removeEventListener('change', handleMediaChange)
        else mediaQuery.removeListener?.(handleMediaChange)
      }
      releasePendingLoad()
      currentFrame = null
      frameReady = false
    }
  }, [embedUrl, loadQueue, retainLoadedOnDesktop])

  const status: EmbedStatus = !embedUrl ? 'unavailable' : state.url === embedUrl ? state.status : 'idle'
  return { containerRef, frame: state.url === embedUrl ? state.frame : null, status }
}
