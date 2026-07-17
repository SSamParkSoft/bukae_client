import { create } from 'zustand'

interface AuthUser {
  id: string
  email: string | null
  name: string
  profileImageUrl: string | null
}

interface AuthStore {
  user: AuthUser | null
  sessionInvalidated: boolean
  setUser: (user: AuthUser) => void
  clearUser: () => void
}

export const useAuthStore = create<AuthStore>()((set) => ({
  user: null,
  sessionInvalidated: false,
  setUser: (user) => set({ user, sessionInvalidated: false }),
  clearUser: () => set({ user: null, sessionInvalidated: true }),
}))
