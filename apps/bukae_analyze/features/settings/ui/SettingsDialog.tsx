'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { PwaInstallGuide } from '@/components/pwa/PwaInstallPromotion'
import type { PwaInstallState } from '@/lib/pwa/usePwaInstall'
import type { CurrentUser } from '@/lib/services/auth'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { AccountSettingsPanel } from './AccountSettingsPanel'
import { AccountWithdrawalDialog } from './AccountWithdrawalDialog'
import { ConnectedAppsPanel } from './ConnectedAppsPanel'
import { BillingSettingsPanel } from './BillingSettingsPanel'
import { SettingsDialogFrame } from './SettingsDialogFrame'
import { SubscriptionSettingsPanel } from './SubscriptionSettingsPanel'

export interface SettingsDialogProps {
  install: PwaInstallState
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  currentUser: CurrentUser
  isLoggingOut: boolean
  onLogout: () => Promise<void>
}

export function SettingsDialog({
  install,
  open,
  onClose,
  returnFocusRef,
  currentUser,
  isLoggingOut,
  onLogout,
}: SettingsDialogProps) {
  const [installGuide, setInstallGuide] = useState<'unavailable' | 'failed' | null>(null)
  const closeInstallGuide = useCallback(() => setInstallGuide(null), [])
  const [withdrawalOwner, setWithdrawalOwner] = useState<string | null>(null)
  const withdrawalOpen = withdrawalOwner !== null
  const withdrawalTriggerRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const withdrawalOpenRef = useRef(withdrawalOpen)
  const openWithdrawal = useCallback(() => setWithdrawalOwner(currentUser.id), [currentUser.id])
  const closeWithdrawal = useCallback(() => setWithdrawalOwner(null), [])
  const closeSettingsOrWithdrawal = useCallback(() => {
    if (withdrawalOpenRef.current) {
      setWithdrawalOwner(null)
      return
    }
    onCloseRef.current()
  }, [])

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    withdrawalOpenRef.current = withdrawalOpen
  }, [withdrawalOpen])

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWithdrawalOwner(null)
      setInstallGuide(null)
    }
  }, [open])

  const download = async () => {
    const outcome = await install.requestInstall()
    if (outcome === 'unavailable' || outcome === 'failed') setInstallGuide(outcome)
  }

  return (
    <>
      <ModalPortal>
        <SettingsDialogFrame
          open={open}
          onClose={closeSettingsOrWithdrawal}
          returnFocusRef={returnFocusRef}
          onDownload={() => { void download() }}
          downloadDisabled={!install.isReady || install.isInstalled || install.isPrompting}
          downloadLabel={install.isInstalled ? '설치됨' : install.isPrompting ? '설치 중…' : '다운로드'}
          panels={{
            account: (
              <AccountSettingsPanel
                currentUser={currentUser}
                isLoggingOut={isLoggingOut}
                onLogout={onLogout}
                onOpenWithdrawal={openWithdrawal}
                withdrawalTriggerRef={withdrawalTriggerRef}
              />
            ),
            subscription: <SubscriptionSettingsPanel />,
            billing: <BillingSettingsPanel />,
            ...(process.env.NEXT_PUBLIC_MCP_ENABLED === 'true'
              ? { connectedApps: <ConnectedAppsPanel key={currentUser.id} /> }
              : {}),
          }}
        />
      </ModalPortal>
      <ModalPortal>
        <AccountWithdrawalDialog
          open={open && withdrawalOpen}
          expectedUserId={withdrawalOwner}
          onClose={closeWithdrawal}
          returnFocusRef={withdrawalTriggerRef}
          onWithdrawn={closeWithdrawal}
        />
      </ModalPortal>
      {open && installGuide ? <PwaInstallGuide install={install} onClose={closeInstallGuide} error={installGuide === 'failed'} /> : null}
    </>
  )
}
