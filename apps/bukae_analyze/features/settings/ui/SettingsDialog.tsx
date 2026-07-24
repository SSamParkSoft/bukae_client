'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { CurrentUser } from '@/lib/services/auth'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { AccountSettingsPanel } from './AccountSettingsPanel'
import { AccountWithdrawalDialog } from './AccountWithdrawalDialog'
import { BillingSettingsPanel } from './BillingSettingsPanel'
import { SettingsDialogFrame } from './SettingsDialogFrame'
import { SubscriptionCreditSettingsPanel } from './SubscriptionCreditSettingsPanel'

export interface SettingsDialogProps {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  currentUser: CurrentUser
  isLoggingOut: boolean
  onLogout: () => Promise<void>
}

export function SettingsDialog({
  open,
  onClose,
  returnFocusRef,
  currentUser,
  isLoggingOut,
  onLogout,
}: SettingsDialogProps) {
  const [withdrawalOpen, setWithdrawalOpen] = useState(false)
  const withdrawalTriggerRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const withdrawalOpenRef = useRef(withdrawalOpen)
  const openWithdrawal = useCallback(() => setWithdrawalOpen(true), [])
  const closeWithdrawal = useCallback(() => setWithdrawalOpen(false), [])
  const closeSettingsOrWithdrawal = useCallback(() => {
    if (withdrawalOpenRef.current) {
      setWithdrawalOpen(false)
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setWithdrawalOpen(false)
  }, [open])

  return (
    <>
      <ModalPortal>
        <SettingsDialogFrame
          open={open}
          onClose={closeSettingsOrWithdrawal}
          returnFocusRef={returnFocusRef}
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
            'subscription-credit': <SubscriptionCreditSettingsPanel />,
            billing: <BillingSettingsPanel />,
          }}
        />
      </ModalPortal>
      <ModalPortal>
        <AccountWithdrawalDialog
          open={open && withdrawalOpen}
          onClose={closeWithdrawal}
          returnFocusRef={withdrawalTriggerRef}
          onWithdrawn={closeWithdrawal}
        />
      </ModalPortal>
    </>
  )
}
