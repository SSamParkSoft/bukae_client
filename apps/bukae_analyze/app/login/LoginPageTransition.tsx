'use client'

import { ReactNode, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

export const LOGIN_REDIRECT_START_EVENT = 'bukae:login-redirect-start'
export const LOGIN_REDIRECT_FADE_DURATION_MS = 180
export const LOGIN_REDIRECT_NAVIGATION_DELAY_MS = 220

export function LoginPageTransition({ children }: { children: ReactNode }) {
  const [isLeaving, setIsLeaving] = useState(false)

  useEffect(() => {
    const handleRedirectStart = () => setIsLeaving(true)

    window.addEventListener(LOGIN_REDIRECT_START_EVENT, handleRedirectStart)
    return () => {
      window.removeEventListener(LOGIN_REDIRECT_START_EVENT, handleRedirectStart)
    }
  }, [])

  return (
    <div className="relative min-h-dvh">
      <motion.div
        className="flex min-h-dvh flex-col"
        animate={{
          opacity: isLeaving ? 0 : 1,
          y: isLeaving ? -4 : 0,
        }}
        transition={{
          duration: LOGIN_REDIRECT_FADE_DURATION_MS / 1000,
          ease: 'easeOut',
        }}
      >
        {children}
      </motion.div>

      <AnimatePresence>
        {isLeaving ? (
          <motion.div
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{
              delay: LOGIN_REDIRECT_FADE_DURATION_MS / 1000,
              duration: 0.16,
              ease: 'easeOut',
            }}
            role="status"
            aria-label="로그인 연결 중"
          >
            <div className="flex flex-col items-center gap-5">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/25 border-t-white" />
              <p className="font-24-md text-white">로그인 처리중입니다</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
