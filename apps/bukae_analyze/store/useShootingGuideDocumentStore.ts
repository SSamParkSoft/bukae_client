import { create } from 'zustand'
import type { ShootingGuideViewModel } from '@/features/shootingGuide/types/viewModel'

interface ShootingGuideDocumentStore {
  viewModel: ShootingGuideViewModel | null
  setViewModel: (viewModel: ShootingGuideViewModel | null) => void
  reset: () => void
}

export const useShootingGuideDocumentStore = create<ShootingGuideDocumentStore>()((set) => ({
  viewModel: null,
  setViewModel: (viewModel) => set({ viewModel }),
  reset: () => set({ viewModel: null }),
}))
