import { create } from 'zustand'

interface AuthUser {
  id: string
  email: string | null
  name: string
  profileImageUrl: string | null
}

export type SessionBootstrapStatus = 'checking' | 'authenticated' | 'guest' | 'unavailable'

interface AuthStore {
  user: AuthUser | null
  sessionInvalidated: boolean
  sessionGeneration: number
  sessionBootstrapStatus: SessionBootstrapStatus
  setUser: (user: AuthUser) => void
  clearUser: () => void
  syncUserIfCurrent: (user: AuthUser, capturedGeneration: number) => boolean
  clearUserIfCurrent: (capturedGeneration: number) => boolean
}

export const useAuthStore = create<AuthStore>()((set) => ({
  user: null,
  sessionInvalidated: false,
  sessionGeneration: 0,
  sessionBootstrapStatus: 'checking',
  setUser: (user) => set((state) => ({
    user,
    sessionBootstrapStatus: 'authenticated',
    sessionInvalidated: false,
    sessionGeneration: state.sessionGeneration + 1,
  })),
  clearUser: () => set((state) => ({
    user: null,
    sessionInvalidated: true,
    sessionGeneration: state.sessionGeneration + 1,
    sessionBootstrapStatus: 'guest',
  })),
  syncUserIfCurrent: (user, capturedGeneration) => {
    let applied = false
    set((state) => {
      if (state.sessionInvalidated || state.sessionGeneration !== capturedGeneration) {
        return state
      }

      applied = true
      return { user, sessionBootstrapStatus: 'authenticated' }
    })
    return applied
  },
  clearUserIfCurrent: (capturedGeneration) => {
    let applied = false
    set((state) => {
      if (state.sessionInvalidated || state.sessionGeneration !== capturedGeneration) {
        return state
      }

      applied = true
      return {
        user: null,
        sessionInvalidated: true,
        sessionGeneration: state.sessionGeneration + 1,
        sessionBootstrapStatus: 'guest',
      }
    })
    return applied
  },
}))
