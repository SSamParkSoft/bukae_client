'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import styles from './HomeEntrance.module.css'

const SESSION_KEY = 'bukae.home-entrance.seen'
let seenInThisTab = false

export function HomeEntrance({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let seen = false
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === '1'
    } catch {
      seen = seenInThisTab
    }
    const reveal = () => { root.dataset.ready = 'true' }
    if (seen) {
      reveal()
      return
    }
    delete root.dataset.ready

    let disposed = false
    let started = false
    let frame = 0
    let timeout = 0
    let finished = false
    const animations: Animation[] = []
    const restoreInteraction: Array<() => void> = []
    const finish = () => {
      if (finished) return
      finished = true
      animations.forEach((animation) => animation.cancel())
      restoreInteraction.forEach((restore) => restore())
      reveal()
      window.clearTimeout(timeout)
      window.removeEventListener('resize', finish)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reducedMotion.removeEventListener('change', onMotionChange)
    }
    const onVisibilityChange = () => { if (document.hidden) finish() }
    const onMotionChange = () => { if (reducedMotion.matches) finish() }
    const start = () => {
      if (disposed || started) return
      started = true

      const logo = root.querySelector<HTMLElement>('[data-home-logo]')
      const symbol = root.querySelector<HTMLElement>('[data-home-symbol]')
      const wordmark = root.querySelector<HTMLElement>('[data-home-wordmark]')
      if (!logo || !symbol || !wordmark || reducedMotion.matches || document.hidden || window.scrollY > 0) {
        finish()
        return
      }
      try {
        const logoBounds = logo.getBoundingClientRect()
        const symbolBounds = symbol.getBoundingClientRect()
        const centerY = (window.visualViewport?.height ?? window.innerHeight) / 2
        const offsetY = centerY - logoBounds.top - logoBounds.height / 2
        const offsetX = window.innerWidth / 2 - symbolBounds.left - symbolBounds.width / 2
        const animate = (element: HTMLElement, keyframes: Keyframe[], duration: number, delay = 0) => {
          animations.push(element.animate(keyframes, {
            duration, delay, fill: 'both', easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }))
        }
        animate(logo, [
          { transform: `translateY(${offsetY}px)` },
          { transform: 'translateY(0)' },
        ], 700, 1000)
        animate(symbol, [{ opacity: 0 }, { opacity: 1 }], 420)
        animate(symbol, [{ transform: `translateX(${offsetX}px)` }, { transform: 'translateX(0)' }], 550, 420)
        animate(wordmark, [
          { opacity: 0, clipPath: 'inset(0 100% 0 0)', transform: 'translateX(10px)' },
          { opacity: 1, clipPath: 'inset(0 0 0 0)', transform: 'translateX(0)' },
        ], 550, 450)
        const content = root.querySelectorAll<HTMLElement>('[data-home-enter], footer')
        content.forEach((element, index) => {
          const wasInert = element.inert
          element.inert = true
          restoreInteraction.push(() => { element.inert = wasInert })
          animate(element, [
            { opacity: 0, transform: 'translateY(14px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ], 450, 1300 + index * 100)
        })
        reveal()
        seenInThisTab = true
        try { sessionStorage.setItem(SESSION_KEY, '1') } catch { /* Use the tab flag. */ }
        window.addEventListener('resize', finish)
        document.addEventListener('visibilitychange', onVisibilityChange)
        reducedMotion.addEventListener('change', onMotionChange)
        timeout = window.setTimeout(finish, 1800 + content.length * 100)
      } catch {
        finish()
      }
    }

    // Allow the wordmark font to settle without blocking entry on a slow font CDN.
    const fontWait = window.setTimeout(() => {
      frame = window.requestAnimationFrame(start)
    }, 400)
    void document.fonts.ready.then(() => {
      if (disposed || started) return
      window.clearTimeout(fontWait)
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(start)
    })
    return () => {
      disposed = true
      window.clearTimeout(fontWait)
      window.cancelAnimationFrame(frame)
      finish()
    }
  }, [])

  return (
    <div ref={rootRef} className={`${styles.entrance} flex flex-1 flex-col`}>
      {children}
    </div>
  )
}
