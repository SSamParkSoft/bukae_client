'use client'

import type { RefObject } from 'react'
import type { CurrentUser } from '@/lib/services/auth'
import { AccountSettingsPanel } from './AccountSettingsPanel'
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
  return (
    <SettingsDialogFrame
      open={open}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      panels={{
        account: (
          <AccountSettingsPanel
            currentUser={currentUser}
            isLoggingOut={isLoggingOut}
            onLogout={onLogout}
          />
        ),
        'subscription-credit': <SubscriptionCreditSettingsPanel />,
        billing: <BillingSettingsPanel />,
      }}
    />
  )
}
