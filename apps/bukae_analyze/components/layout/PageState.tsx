import type { ReactNode } from 'react'

// Keep ancestors unpositioned: AppShell's main viewport is the containing block.
// Local card/modal states must keep their own layout instead of using this frame.
export function PageState({ children }: { children: ReactNode }) {
  return (
    <div data-page-state className="pointer-events-none absolute inset-0 z-10 flex overflow-y-auto px-6 py-8">
      <div data-page-state-content className="pointer-events-auto m-auto w-full min-w-0">
        {children}
      </div>
    </div>
  )
}
