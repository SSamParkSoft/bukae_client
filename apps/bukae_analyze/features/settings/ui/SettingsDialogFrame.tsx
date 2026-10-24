'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Download, CreditCard, ReceiptText, Link2, UserRound, X, type LucideIcon } from 'lucide-react'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'

export type SettingsTabId = 'account' | 'subscription' | 'billing' | 'connectedApps'

const SETTINGS_TABS: Array<{ id: SettingsTabId; label: string; icon: LucideIcon }> = [
  { id: 'account', label: '계정', icon: UserRound },
  { id: 'subscription', label: '구독', icon: CreditCard },
  { id: 'billing', label: '결제 및 청구', icon: ReceiptText },
  { id: 'connectedApps', label: '연결된 앱', icon: Link2 },
]

export interface SettingsDialogFrameProps {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  panels: Record<Exclude<SettingsTabId, 'connectedApps'>, ReactNode> & { connectedApps?: ReactNode }
  onDownload: () => void
  downloadDisabled?: boolean
  downloadLabel?: string
}

export function SettingsDialogFrame({
  open,
  onClose,
  returnFocusRef,
  panels,
  onDownload,
  downloadDisabled = false,
  downloadLabel = '다운로드',
}: SettingsDialogFrameProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('account')
  const tabRefs = useRef<Partial<Record<SettingsTabId, HTMLButtonElement | null>>>({})
  const dialogRef = useDialogFocus({ open, onClose, returnFocusRef })

  useEffect(() => {
    // The dialog closes before the next open cycle, so reset the initial tab here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setActiveTab('account')
  }, [open])

  if (!open) return null

  const tabs = SETTINGS_TABS.filter((tab) => tab.id !== 'connectedApps' || panels.connectedApps !== undefined)
  const activeTabIndex = tabs.findIndex((tab) => tab.id === activeTab)
  const activePanelId = `settings-panel-${activeTab}`

  const selectTab = (tab: SettingsTabId, shouldFocus = false) => {
    setActiveTab(tab)
    if (shouldFocus) tabRefs.current[tab]?.focus()
  }

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = activeTabIndex >= 0 ? activeTabIndex : 0
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = tabs.length - 1
    if (nextIndex === null) return

    event.preventDefault()
    const nextTab = tabs[nextIndex]
    if (nextTab) selectTab(nextTab.id, true)
  }

  return (
    <div
      data-testid="settings-dialog-backdrop"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-brand/70 px-3 py-[max(12px,env(safe-area-inset-top),env(safe-area-inset-bottom))] backdrop-blur-[6px] sm:p-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-dialog-title"
        className="flex h-[min(680px,calc(100dvh-48px))] max-h-full w-full flex-col sm:h-[600px] sm:max-h-[calc(100dvh-64px)] sm:flex-row max-w-[720px] overflow-hidden rounded-2xl border border-white/10 bg-brand/95 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong"
      >
        <aside className="w-full shrink-0 border-b border-white/10 p-3 sm:w-[180px] sm:border-r sm:border-b-0 sm:p-4">
          <div className="flex items-center justify-between gap-3 sm:items-start">
            <h2 id="settings-dialog-title" className="font-18-md text-white">설정</h2>
            <button
              type="button"
              aria-label="설정 닫기"
              onClick={onClose}
              className="inline-flex size-9 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              <X aria-hidden size={18} strokeWidth={1.8} />
            </button>
          </div>
          <div className="mt-3 flex min-w-0 gap-1 overflow-x-auto pb-1 sm:mt-5 sm:block sm:overflow-visible sm:pb-0">
            <div role="tablist" aria-label="설정 메뉴" className="flex shrink-0 gap-1 sm:block sm:space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                  key={tab.id}
                  ref={(element) => { tabRefs.current[tab.id] = element }}
                  type="button"
                  role="tab"
                  id={`settings-tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`settings-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={handleTabKeyDown}
                  className={activeTab === tab.id
                    ? 'flex w-auto shrink-0 items-center whitespace-nowrap rounded-xl sm:w-full bg-highlight/15 px-3 py-2.5 text-left font-13-md text-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'
                    : 'flex w-auto shrink-0 items-center whitespace-nowrap rounded-xl sm:w-full px-3 py-2.5 text-left font-13-md text-white/55 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'}
                >
                  <Icon aria-hidden size={16} className="mr-2 shrink-0" />
                  {tab.label}
                </button>
                )
              })}
            </div>
            <button
              type="button"
              onClick={onDownload}
              disabled={downloadDisabled}
              className="sm:mt-1 flex w-auto shrink-0 items-center whitespace-nowrap rounded-xl sm:w-full px-3 py-2.5 text-left font-13-md text-white/55 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              <Download aria-hidden size={16} className="mr-2 shrink-0" />
              {downloadLabel}
            </button>
          </div>
        </aside>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div
            id={activePanelId}
            role="tabpanel"
            aria-labelledby={`settings-tab-${activeTab}`}
            tabIndex={0}
            className="min-h-full outline-none"
          >
            {panels[activeTab]}
          </div>
        </div>
      </section>
    </div>
  )
}
