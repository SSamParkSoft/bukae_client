'use client'

import { useState } from 'react'
import { BillingTransactionDetail } from '@/features/billing/ui/BillingTransactionDetail'
import { BillingTransactionList } from '@/features/billing/ui/BillingTransactionList'

export function BillingSettingsPanel() {
  const [selectedTransactionId, setSelectedTransactionId] = useState<string | null>(null)

  return (
    <section aria-labelledby="billing-settings-title" className="space-y-5">
      {selectedTransactionId ? (
        <BillingTransactionDetail
          key={selectedTransactionId}
          paymentTransactionId={selectedTransactionId}
          onBack={() => setSelectedTransactionId(null)}
        />
      ) : (
        <>
          <div>
            <p className="font-13-md text-white/50">결제 및 청구</p>
            <h3 id="billing-settings-title" className="mt-2 font-20-md text-white">결제내역</h3>
            <p className="mt-2 font-14-rg leading-6 text-white/60">
              Pro 구독 결제내역을 확인할 수 있습니다.
            </p>
          </div>
          <BillingTransactionList onSelect={setSelectedTransactionId} />
        </>
      )}
    </section>
  )
}
