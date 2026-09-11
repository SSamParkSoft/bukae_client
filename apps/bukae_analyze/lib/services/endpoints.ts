/**
 * API 엔드포인트 상수
 *
 * 엔드포인트 변경 시 이 파일만 수정한다.
 * Service 함수에서 직접 문자열로 쓰지 않는다.
 *
 * next.config.ts의 rewrites 덕분에 브라우저에서 `/api/v1/...`으로 호출하면
 * Next.js 서버가 NEXT_PUBLIC_API_BASE_URL로 프록시한다. (CORS 불필요)
 */
const BASE = "/api/v1"

export const API_ENDPOINTS = {
  history: `${BASE}/history`,
  historyItem: (itemType: string, itemId: string) => `${BASE}/history/items/${itemType}/${itemId}`,
  historyItems: `${BASE}/history/items`,
  historyCommonItem: (commonAnalysisId: string) => `${BASE}/history/common/${commonAnalysisId}`,
  auth: {
    login:  `${BASE}/auth/login`,
    refresh: `${BASE}/auth/refresh`,
    logout:  `${BASE}/auth/logout`,
  },
  users: {
    me: `${BASE}/users/me`,
    withdrawalCheck: `${BASE}/users/me/withdrawal-check`,
  },
  credits: {
    summary: `${BASE}/user/credit/balance`,
    account: `${BASE}/user/credit/account`,
    quote: `${BASE}/user/credit/quote`,
  },
  billing: {
    subscriptionPurchase: `${BASE}/user/billing/subscriptions/purchase`,
    checkoutSessions: `${BASE}/user/billing/checkout-sessions`,
    billingAuthorizationConfirm: `${BASE}/user/billing/toss/billing-authorizations/confirm`,
    paymentConfirm: `${BASE}/user/billing/toss/payments/confirm`,
    checkoutSession: (checkoutSessionId: string) =>
      `${BASE}/user/billing/checkout-sessions/${checkoutSessionId}`,
    transactions: `${BASE}/user/billing/transactions`,
    transaction: (paymentTransactionId: string) =>
      `${BASE}/user/billing/transactions/${paymentTransactionId}`,
    subscription: `${BASE}/user/billing/subscription`,
    cancelSubscription: (subscriptionId: string) =>
      `${BASE}/user/billing/subscriptions/${subscriptionId}/cancel`,
    resumeSubscription: (subscriptionId: string) =>
      `${BASE}/user/billing/subscriptions/${subscriptionId}/resume`,
    refundSubscription: (subscriptionId: string) =>
      `${BASE}/user/billing/subscriptions/${subscriptionId}/refund`,
    refundQuote: (subscriptionId: string) =>
      `${BASE}/user/billing/subscriptions/${subscriptionId}/refund-quote`,
    transactionRefundQuote: (paymentTransactionId: string) =>
      `${BASE}/user/billing/transactions/${paymentTransactionId}/refund-quote`,
    transactionRefund: (paymentTransactionId: string) =>
      `${BASE}/user/billing/transactions/${paymentTransactionId}/refund`,
    paymentMethod: (paymentMethodId: string) =>
      `${BASE}/user/billing/payment-methods/${paymentMethodId}`,
  },
  projects: {
    list:   `${BASE}/projects`,
    history: `${BASE}/projects/history`,
    detail: (projectId: string) => `${BASE}/projects/${projectId}`,
    benchmark:         (projectId: string) => `${BASE}/projects/${projectId}/benchmark`,
    benchmarkAnalysis: (projectId: string) => `${BASE}/projects/${projectId}/benchmark-analysis`,
    intake:            (projectId: string) => `${BASE}/projects/${projectId}/intake`,
    planning:          (projectId: string) => `${BASE}/projects/${projectId}/planning`,
    planningMessages:  (projectId: string) => `${BASE}/projects/${projectId}/planning/messages`,
    briefs:            (projectId: string) => `${BASE}/projects/${projectId}/briefs`,
    briefDetail:       (projectId: string, briefVersionId: string) => `${BASE}/projects/${projectId}/briefs/${briefVersionId}`,
    briefApprove:      (projectId: string, briefVersionId: string) => `${BASE}/projects/${projectId}/briefs/${briefVersionId}/approve`,
    generations:       (projectId: string) => `${BASE}/projects/${projectId}/generations`,
    generation:        (projectId: string, generationRequestId: string) => `${BASE}/projects/${projectId}/generations/${generationRequestId}`,
    generationArtifact: (projectId: string, generationRequestId: string, artifactType: string) =>
      `${BASE}/projects/${projectId}/generations/${generationRequestId}/artifacts/${artifactType}`,
    referenceTemplatePreparations: (projectId: string) =>
      `${BASE}/projects/${projectId}/planning/reference-template/preparations`,
    referenceTemplatePreparation: (projectId: string, preparationId: string) =>
      `${BASE}/projects/${projectId}/planning/reference-template/preparations/${preparationId}`,
    timeline:          (projectId: string) => `${BASE}/projects/${projectId}/timeline`,
    sceneTranscripts:  (projectId: string) => `${BASE}/projects/${projectId}/benchmark-analysis/scene-transcripts`,
  },
  referenceIntelligence: {
    analyses: `${BASE}/reference-analyses`,
    analysis: (referenceAnalysisId: string) => `${BASE}/reference-analyses/${referenceAnalysisId}`,
    result: (referenceAnalysisId: string) => `${BASE}/reference-analyses/${referenceAnalysisId}/result`,
    history: `${BASE}/reference-analyses`,
    categories: `${BASE}/reference-categories`,
    artifactUnlock: (referenceAnalysisId: string) => `${BASE}/reference-analyses/${referenceAnalysisId}/artifacts/unlock`,
    guideGenerations: (referenceAnalysisId: string) => `${BASE}/reference-analyses/${referenceAnalysisId}/guide-generations`,
    guideGeneration: (referenceAnalysisId: string, generationRequestId: string) => `${BASE}/reference-analyses/${referenceAnalysisId}/guide-generations/${generationRequestId}`,
  },
  referenceIdeation: {
    create: `${BASE}/reference-ideations`,
    history: `${BASE}/reference-ideations`,
    detail: (referenceIdeationId: string) => `${BASE}/reference-ideations/${encodeURIComponent(referenceIdeationId)}`,
    artifactUnlock: (referenceIdeationId: string) => `${BASE}/reference-ideations/${encodeURIComponent(referenceIdeationId)}/artifacts/unlock`,
  },
} as const
