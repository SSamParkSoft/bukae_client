import 'reflect-metadata'

import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Logger,
  Module,
  Param,
  Post,
  Query,
  Redirect,
} from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { randomUUID } from 'node:crypto'

const PORT = Number(process.env.MOCK_API_PORT ?? 4410)
const ANALYZE_ORIGIN = process.env.E2E_ANALYZE_ORIGIN ?? 'http://localhost:3302'

const TEST_USER = {
  id: '99999999-9999-4999-8999-999999999999',
  email: 'e2e@bukae.test',
  name: 'E2E Tester',
  nickname: 'E2E Tester',
  profileImageUrl: null,
}

const MANUAL_TRANSACTION_ID = '11111111-1111-4111-8111-111111111141'
const PG_TRANSACTION_ID = '11111111-1111-4111-8111-111111111142'

type WithdrawalScenario = 'allowed' | 'blocked' | 'stale'

const revokedWithdrawalTokens = new Set<string>()

function withdrawalToken(value?: string) {
  const token = value?.trim()
  return token ? token : null
}

function withdrawalScenario(value?: string): WithdrawalScenario {
  if (value === 'blocked' || value === 'stale') return value
  return 'allowed'
}

function withdrawalCheckFixture(scenario: WithdrawalScenario) {
  if (scenario === 'allowed') {
    return {
      allowed: true,
      code: 'ACCOUNT_WITHDRAWAL_ALLOWED',
      blockers: [],
    }
  }

  return {
    allowed: false,
    code: 'ACCOUNT_WITHDRAWAL_BLOCKED',
    blockers: [{
      code: scenario === 'stale' ? 'PAYMENT_IN_PROGRESS' : 'ACTIVE_SUBSCRIPTION',
      message: scenario === 'stale' ? '결제 상태가 변경되어 탈퇴 가능 여부를 다시 확인해 주세요.' : '활성 구독이 있어요.',
    }],
  }
}

function billingTransactionDetail(paymentTransactionId: string) {
  if (paymentTransactionId === MANUAL_TRANSACTION_ID) {
    return {
      paymentTransactionId,
      displayReference: 'BKA-11111141',
      productCode: 'PRO_SIX_MONTH',
      status: 'PAID',
      amountKrw: 41_400,
      currency: 'KRW',
      paidAt: '2026-07-15T12:30:00',
      createdAt: '2026-07-15T12:29:00',
      statusChangedAt: '2026-07-15T12:30:00',
      serviceStartAt: '2026-07-15T12:30:00',
      serviceEndAt: '2027-01-15T12:30:00',
      refundedAmountKrw: 0,
      remainingAmountKrw: 41_400,
      refundStatus: 'NONE',
      testPayment: true,
      receiptUrl: null,
    }
  }

  if (paymentTransactionId === PG_TRANSACTION_ID) {
    return {
      paymentTransactionId,
      displayReference: 'BKA-11111142',
      productCode: 'PRO_MONTHLY',
      status: 'PAID',
      amountKrw: 13_800,
      currency: 'KRW',
      paidAt: '2026-07-14T12:30:00',
      createdAt: '2026-07-14T12:29:00',
      statusChangedAt: '2026-07-14T12:30:00',
      serviceStartAt: '2026-07-14T12:30:00',
      serviceEndAt: '2026-08-14T12:30:00',
      refundedAmountKrw: 0,
      remainingAmountKrw: 13_800,
      refundStatus: 'PROCESSING',
      testPayment: false,
      receiptUrl: 'https://receipt.example.test/pg-transaction',
    }
  }

  return null
}

function billingTransactionSummaries() {
  return [
    billingTransactionDetail(MANUAL_TRANSACTION_ID),
    billingTransactionDetail(PG_TRANSACTION_ID),
  ].map((transaction) => {
    if (!transaction) return transaction
    const {
      displayReference: _displayReference,
      statusChangedAt: _statusChangedAt,
      serviceStartAt: _serviceStartAt,
      serviceEndAt: _serviceEndAt,
      refundedAmountKrw: _refundedAmountKrw,
      remainingAmountKrw: _remainingAmountKrw,
      refundStatus: _refundStatus,
      receiptUrl: _receiptUrl,
      ...summary
    } = transaction
    return summary
  })
}

type CreditScenario = 'beta' | 'active' | 'cancel-scheduled' | 'no-current' | 'restricted' | 'error' | 'delayed'

const CREDIT_CATALOG = {
  policyVersion: 'v1',
  beta: { initialCredits: 3_000 },
  proMonthly: {
    productCode: 'PRO_MONTHLY',
    priceKrw: 13_800,
    monthlyCredits: 7_000,
    termMonths: 1,
    periodCount: 1,
    refundPerPeriodKrw: 0,
    creditValidity: 'P3M',
  },
  proSixMonth: {
    productCode: 'PRO_SIX_MONTH',
    priceKrw: 41_400,
    monthlyCredits: 7_000,
    termMonths: 6,
    periodCount: 6,
    refundPerPeriodKrw: 6_900,
    creditValidity: 'P3M',
  },
  topUp: { priceKrw: 10_000, credits: 7_000 },
} as const

const EMPTY_BUCKET = { available: 0, reserved: 0, refundHeld: 0 } as const

function creditScenario(value?: string): CreditScenario {
  switch (value) {
    case 'active':
    case 'cancel-scheduled':
    case 'no-current':
    case 'restricted':
    case 'error':
    case 'delayed':
      return value
    default:
      return 'beta'
  }
}

function creditAccountFixture(scenario: CreditScenario) {
  const base = {
    purchaseEnabled: false,
    topUpEligibility: { eligible: false, reason: 'PURCHASE_DISABLED' },
    catalog: CREDIT_CATALOG,
  }

  if (scenario === 'active') {
    return {
      ...base,
      balance: 9_000,
      planName: 'pro',
      currentSubscription: {
        subscriptionId: '11111111-1111-4111-8111-111111111121',
        productCode: 'PRO_MONTHLY',
        status: 'ACTIVE',
        termMonths: 1,
        serviceStartAt: '2026-07-14T12:00:00',
        serviceEndAt: '2026-08-14T12:00:00',
        currentPeriod: {
          periodId: '22222222-2222-4222-8222-222222222221',
          periodIndex: 1,
          status: 'GRANTED',
          periodStartAt: '2026-07-14T12:00:00',
          periodEndAt: '2026-08-14T12:00:00',
          creditAmount: 7_000,
        },
        cancellationScheduled: false,
        cancellationRequestedAt: null,
        cancellationEffectiveAt: null,
      },
      bucketTotals: {
        beta: { available: 2_000, reserved: 0, refundHeld: 0 },
        proPlan: { available: 7_000, reserved: 0, refundHeld: 0 },
        topUp: EMPTY_BUCKET,
      },
      nearestExpiry: '2026-10-14T12:00:00',
    }
  }

  if (scenario === 'cancel-scheduled') {
    return {
      ...base,
      balance: 10_000,
      planName: 'pro',
      currentSubscription: {
        subscriptionId: '11111111-1111-4111-8111-111111111122',
        productCode: 'PRO_SIX_MONTH',
        status: 'CANCEL_SCHEDULED',
        termMonths: 6,
        serviceStartAt: '2026-07-14T12:00:00',
        serviceEndAt: '2027-01-14T12:00:00',
        currentPeriod: {
          periodId: '22222222-2222-4222-8222-222222222222',
          periodIndex: 1,
          status: 'USED',
          periodStartAt: '2026-07-14T12:00:00',
          periodEndAt: '2026-08-14T12:00:00',
          creditAmount: 7_000,
        },
        cancellationScheduled: true,
        cancellationRequestedAt: '2026-07-20T12:00:00',
        cancellationEffectiveAt: '2027-01-14T12:00:00',
      },
      bucketTotals: {
        beta: { available: 2_000, reserved: 0, refundHeld: 0 },
        proPlan: { available: 7_000, reserved: 0, refundHeld: 0 },
        topUp: { available: 1_000, reserved: 0, refundHeld: 0 },
      },
      nearestExpiry: '2026-10-14T12:00:00',
    }
  }

  if (scenario === 'restricted') {
    return {
      ...base,
      balance: 7_000,
      planName: 'pro',
      currentSubscription: {
        subscriptionId: '11111111-1111-4111-8111-111111111123',
        productCode: 'PRO_SIX_MONTH',
        status: 'REVIEW_REQUIRED',
        termMonths: 6,
        serviceStartAt: '2026-07-14T12:00:00',
        serviceEndAt: '2027-01-14T12:00:00',
        currentPeriod: {
          periodId: '22222222-2222-4222-8222-222222222223',
          periodIndex: 1,
          status: 'REVIEW_REQUIRED',
          periodStartAt: '2026-07-14T12:00:00',
          periodEndAt: '2026-08-14T12:00:00',
          creditAmount: 7_000,
        },
        cancellationScheduled: false,
        cancellationRequestedAt: null,
        cancellationEffectiveAt: null,
      },
      bucketTotals: {
        beta: EMPTY_BUCKET,
        proPlan: { available: 7_000, reserved: 0, refundHeld: 0 },
        topUp: EMPTY_BUCKET,
      },
      nearestExpiry: '2026-10-14T12:00:00',
    }
  }

  if (scenario === 'no-current') {
    return {
      ...base,
      balance: 1_000,
      planName: 'beta',
      currentSubscription: null,
      bucketTotals: {
        beta: EMPTY_BUCKET,
        proPlan: EMPTY_BUCKET,
        topUp: { available: 1_000, reserved: 0, refundHeld: 0 },
      },
      nearestExpiry: null,
    }
  }

  return {
    ...base,
    balance: 3_000,
    planName: 'beta',
    currentSubscription: null,
    bucketTotals: {
      beta: { available: 3_000, reserved: 0, refundHeld: 0 },
      proPlan: EMPTY_BUCKET,
      topUp: EMPTY_BUCKET,
    },
    nearestExpiry: null,
  }
}

const FIXTURE_PROJECT_IDS: Record<string, string> = {
  'e2e-analysis-completed': '11111111-1111-4111-8111-111111111111',
  'e2e-analysis-loading': '22222222-2222-4222-8222-222222222222',
  'e2e-analysis-failed': '33333333-3333-4333-8333-333333333333',
  'e2e-generation-completed': '44444444-4444-4444-8444-444444444444',
  'e2e-generation-loading': '55555555-5555-4555-8555-555555555555',
  'e2e-generation-failed': '66666666-6666-4666-8666-666666666666',
  'e2e-planning-active': '77777777-7777-4777-8777-777777777777',
  'e2e-planning-setup-active': '77777777-7777-4777-8777-777777777778',
  'e2e-pt1-active': '88888888-8888-4888-8888-888888888888',
  'e2e-script-tracks-current': '99999999-9999-4999-8999-999999999991',
  'e2e-script-tracks-legacy': '99999999-9999-4999-8999-999999999992',
}

type ProjectState = {
  projectId: string
  sourceUrl: string | null
  status: string
  currentStep: string | null
  activeBriefVersionId: string | null
  lastSummary: string | null
  analysisStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  submissionStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  generationStatus: 'PREPARING' | 'GENERATING_GUIDE' | 'COMPLETED' | 'FAILED'
  planningAnswers: number
  generationRequestId: string | null
  failureMessage: string | null
}

const projects = new Map<string, ProjectState>()

function nowIso(): string {
  return new Date().toISOString()
}

function referenceCaptureDataUrl(title: string, timestamp: string, from: string, to: string) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="${from}" />
          <stop offset="100%" stop-color="${to}" />
        </linearGradient>
        <radialGradient id="glow" cx="45%" cy="32%" r="55%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="720" height="1280" fill="url(#bg)" />
      <rect width="720" height="1280" fill="url(#glow)" />
      <circle cx="558" cy="174" r="108" fill="#ffffff" opacity="0.16" />
      <rect x="72" y="312" width="576" height="456" rx="42" fill="#020617" opacity="0.28" />
      <rect x="112" y="376" width="496" height="88" rx="24" fill="#ffffff" opacity="0.22" />
      <rect x="112" y="504" width="360" height="38" rx="19" fill="#9ffcf4" opacity="0.78" />
      <rect x="112" y="574" width="430" height="30" rx="15" fill="#ffffff" opacity="0.32" />
      <text x="72" y="910" fill="#ffffff" font-family="Arial, sans-serif" font-size="52" font-weight="700">${title}</text>
      <text x="72" y="982" fill="#9ffcf4" font-family="Arial, sans-serif" font-size="34" font-weight="700">${timestamp}</text>
      <text x="72" y="1044" fill="#ffffff" opacity="0.74" font-family="Arial, sans-serif" font-size="28">E2E reference capture</text>
    </svg>
  `.trim()

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function referenceCaptures(scene: 1 | 2) {
  const palette = scene === 1
    ? [
      ['Hook A', '00:01', '#111827', '#0f766e'],
      ['Hook B', '00:02', '#172554', '#14b8a6'],
      ['Hook C', '00:03', '#312e81', '#0891b2'],
    ]
    : [
      ['Demo A', '00:04', '#1f2937', '#7c3aed'],
      ['Demo B', '00:07', '#0f172a', '#2563eb'],
      ['Demo C', '00:09', '#3b0764', '#db2777'],
      ['Demo D', '00:11', '#164e63', '#0d9488'],
    ]

  return palette.map(([title, label, from, to], index) => ({
    image_url: scene === 1 && index === 1
      ? `${ANALYZE_ORIGIN}/e2e-reference-missing.webp`
      : referenceCaptureDataUrl(title, label, from, to),
    timestamp_sec: Number(label.split(':')[1] ?? 0),
    label,
  }))
}

function uuidFor(projectId: string): string {
  return FIXTURE_PROJECT_IDS[projectId] ?? projectId
}

function getOrCreateProject(projectId: string): ProjectState {
  const current = projects.get(projectId)
  if (current) return current

  const state = createFixtureProject(projectId)
  projects.set(projectId, state)
  return state
}

function createFixtureProject(projectId: string): ProjectState {
  if (projectId === 'e2e-analysis-failed') {
    return {
      projectId,
      sourceUrl: 'https://www.youtube.com/watch?v=e2e_failed',
      status: 'FAILED',
      currentStep: 'CATEGORY_SELECTION',
      activeBriefVersionId: null,
      lastSummary: null,
      analysisStatus: 'FAILED',
      submissionStatus: 'FAILED',
      generationStatus: 'FAILED',
      planningAnswers: 0,
      generationRequestId: null,
      failureMessage: '분석 작업이 실패했습니다. 테스트 fixture가 실패 상태를 반환했습니다.',
    }
  }

  if (projectId === 'e2e-analysis-loading') {
    return {
      projectId,
      sourceUrl: 'https://www.youtube.com/watch?v=e2e_loading',
      status: 'PLANNING_IN_PROGRESS',
      currentStep: 'PLANNING',
      activeBriefVersionId: null,
      lastSummary: null,
      analysisStatus: 'PROCESSING',
      submissionStatus: 'PROCESSING',
      generationStatus: 'PREPARING',
      planningAnswers: 0,
      generationRequestId: null,
      failureMessage: null,
    }
  }

  if (projectId.startsWith('e2e-generation')) {
    const failed = projectId === 'e2e-generation-failed'
    const loading = projectId === 'e2e-generation-loading'

    return {
      projectId,
      sourceUrl: 'https://www.youtube.com/watch?v=e2e_generation',
      status: failed ? 'FAILED' : loading ? 'BRIEF_APPROVED' : 'GENERATION_COMPLETED',
      currentStep: 'GENERATION',
      activeBriefVersionId: 'e2e-brief-version-1',
      lastSummary: '테스트 최종 기획안입니다.',
      analysisStatus: 'COMPLETED',
      submissionStatus: 'COMPLETED',
      generationStatus: failed ? 'FAILED' : loading ? 'GENERATING_GUIDE' : 'COMPLETED',
      planningAnswers: 2,
      generationRequestId: failed
        ? 'e2e-generation-request-failed'
        : loading
          ? 'e2e-generation-request-loading'
          : 'e2e-generation-request-completed',
      failureMessage: failed ? '촬영가이드 생성에 실패한 테스트 fixture입니다.' : null,
    }
  }

  if (projectId === 'e2e-planning-active' || projectId === 'e2e-planning-setup-active' || projectId === 'e2e-pt1-active') {
    return {
      projectId,
      sourceUrl: 'https://www.youtube.com/watch?v=e2e_planning',
      status: 'PLANNING_IN_PROGRESS',
      currentStep: 'PLANNING',
      activeBriefVersionId: null,
      lastSummary: null,
      analysisStatus: 'COMPLETED',
      submissionStatus: 'COMPLETED',
      generationStatus: 'PREPARING',
      planningAnswers: 0,
      generationRequestId: null,
      failureMessage: null,
    }
  }

  return {
    projectId,
    sourceUrl: 'https://www.youtube.com/watch?v=e2e_completed',
    status: 'INTAKE_READY',
    currentStep: 'CATEGORY_SELECTION',
    activeBriefVersionId: null,
    lastSummary: '레퍼런스 영상은 빠른 후킹과 명확한 전환 포인트가 강점입니다.',
    analysisStatus: 'COMPLETED',
    submissionStatus: 'COMPLETED',
    generationStatus: 'PREPARING',
    planningAnswers: 0,
    generationRequestId: null,
    failureMessage: null,
  }
}

function projectDetail(state: ProjectState) {
  return {
    projectId: uuidFor(state.projectId),
    userId: '99999999-9999-4999-8999-999999999999',
    status: state.status,
    currentStep: state.currentStep,
    category: 'education',
    title: 'E2E 분석 프로젝트',
    benchmarkUrl: state.sourceUrl,
    activeBriefVersionId: state.activeBriefVersionId,
    activeWorkflowId: null,
    activeRunId: null,
    lastErrorCode: state.failureMessage ? 'E2E_FAILURE' : null,
    lastErrorMessage: state.failureMessage,
    briefStatus: state.activeBriefVersionId ? 'APPROVED' : null,
    generationStatus: state.generationStatus,
    lastSummary: state.lastSummary,
    failure: state.failureMessage
      ? {
        stage: state.currentStep,
        category: 'mock_failure',
        summary: state.failureMessage,
        retryable: true,
        suggestedAction: '테스트 fixture를 completed 상태로 바꿔 다시 확인하세요.',
        source: 'mock-api',
        occurredAt: nowIso(),
        code: 'E2E_FAILURE',
        message: state.failureMessage,
      }
      : null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }
}

function benchmarkAnalysis(state: ProjectState) {
  const failed = state.analysisStatus === 'FAILED'
  const completed = state.analysisStatus === 'COMPLETED'
  const hasRoleSceneFixture = state.projectId === 'e2e-script-tracks-current'

  return {
    submissionStatus: state.submissionStatus,
    analysisStatus: state.analysisStatus,
    projectStatus: state.status,
    currentStep: state.currentStep,
    readyForCategorySelection: completed,
    lastErrorMessage: state.failureMessage,
    analysisProgress: completed
      ? {
        stage: 'completed',
        status: 'COMPLETED',
        percent: 100,
        projectId: state.projectId,
        updatedAt: nowIso(),
        stageIndex: 4,
        stageLabel: '분석 완료',
        stageTotal: 4,
        benchmarkSubmissionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      }
      : {
        stage: failed ? 'failed' : 'analyzing',
        status: state.analysisStatus,
        percent: failed ? 100 : 45,
        projectId: state.projectId,
        updatedAt: nowIso(),
        stageIndex: failed ? 4 : 2,
        stageLabel: failed ? '분석 실패' : '영상 구조 분석 중',
        stageTotal: 4,
        benchmarkSubmissionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      },
    failure: state.failureMessage
      ? {
        message: state.failureMessage,
        summary: state.failureMessage,
        userMessage: state.failureMessage,
      }
      : null,
    normalized_analysis_tabs: completed
      ? {
        source: {
          video: {
            status: 'READY',
            public_url: '',
          },
          metadata: {
            title: 'E2E 레퍼런스 영상',
            uploader: 'Bukae Test',
            source_url: state.sourceUrl,
            view_count: 12000,
            like_count: 850,
            comment_count: 41,
            duration_sec: 42,
            thumbnail_url: '',
            platform_type: 'youtube',
          },
        },
        thumbnail: {
          mainText: '3초 만에 이해되는 핵심 약속',
          ctrGrade: 'A',
          coreAnalysis: '큰 텍스트와 명확한 결과 약속으로 클릭 이유를 빠르게 제공합니다.',
          evidence: ['메인 카피가 결과 중심입니다.', '배경 대비가 높아 모바일에서도 읽기 쉽습니다.'],
          colors: ['#111827', '#f8fafc', '#22c55e'],
          facePresence: '없음',
          emotionTrigger: '궁금증',
          numberEmphasis: true,
          layoutComposition: '좌측 텍스트, 우측 결과 이미지',
        },
        hook: {
          status: 'READY',
          coreCard: {
            pacing: 'fast',
            hookRange: '0~3초',
            openingType: '결과 선공개',
            emotionTrigger: '나도 할 수 있겠다는 기대감',
          },
          evidence: ['첫 문장에서 문제와 결과가 함께 제시됩니다.', '평균 컷 길이: 1.2초'],
          insightBox: {
            visualHook: '완성 결과를 먼저 보여줍니다.',
            firstSentence: '이 방식이면 초보자도 바로 따라할 수 있어요.',
            viewerPositioning: '초보자를 실패하지 않는 사람으로 위치시킵니다.',
          },
          coreAnalysis: '초반 3초 안에 결과와 난이도 장벽 해소를 동시에 전달합니다.',
          scene_pacing_metrics: {
            basis: 'fixture',
            cut_count: 18,
            duration_sec: 42,
            avg_cut_duration_sec: 1.2,
            cut_density_per_10_sec: 4.2,
          },
        },
        structure: {
          scenes: hasRoleSceneFixture
            ? [
              {
                scene_number: 1,
                scene_title: '첫 결과를 보여주는 장면',
                scene_role: '시선을 붙잡는 도입 역할',
                time_range: '0~3초',
                scene_point: '완성 결과를 먼저 보여주며 기대감을 만듭니다.',
                why_it_works: '시청자가 볼 이유를 즉시 이해합니다.',
              },
              {
                scene_number: 2,
                scene_title: '핵심 과정을 증명하는 장면',
                scene_role: '따라 할 수 있음을 설명하는 전개 역할',
                time_range: '3~22초',
                scene_point: '핵심 과정을 단계별로 보여줍니다.',
                why_it_works: '실행 가능성을 증명합니다.',
              },
            ]
            : [
              {
                scene_number: 1,
                scene_role: 'hook',
                time_range: '0~3초',
                scene_point: '완성 결과를 먼저 보여주며 기대감을 만듭니다.',
                why_it_works: '시청자가 볼 이유를 즉시 이해합니다.',
              },
              {
                scene_number: 2,
                scene_role: 'proof_or_demo',
                time_range: '3~22초',
                scene_point: '핵심 과정을 단계별로 보여줍니다.',
                why_it_works: '실행 가능성을 증명합니다.',
              },
            ],
          targetAudience: '짧은 시간 안에 실행 가능한 방법을 찾는 초보자',
          targetAudienceKeywords: ['초보자', '짧은 시간', '실행 가능'],
          editingDirections: [
            {
              key: 'pace',
              title: '빠른 컷 전환',
              summary: '핵심 장면만 남겨 속도감을 유지합니다.',
            },
          ],
          trendContext: '짧고 구체적인 튜토리얼 포맷에 적합합니다.',
          ctaStrategy: '마지막에 저장/따라하기를 유도합니다.',
          directorComment: '결과를 먼저 보여주고 과정을 압축하는 방향이 좋습니다.',
        },
      }
      : undefined,
    analysisVersion: 'e2e-v1',
    videoTypeGuess: 'tutorial',
    hookSummary: completed ? '결과 선공개형 훅' : null,
    editPace: completed ? 'fast' : null,
    subtitleStyleSummary: completed ? '짧은 문장 중심' : null,
    narrationStyleSummary: completed ? '친근한 설명형' : null,
    persuasionStructureSummary: completed ? '결과 제시 후 단계별 증명' : null,
    targetAudienceGuess: completed ? '초보 사용자' : null,
    adaptableElements: completed ? ['결과 선공개', '단계별 증명', '저장 CTA'] : null,
    doNotCopyElements: completed ? ['과장된 성과 표현'] : null,
    benchmarkProfile: completed
      ? {
        profile_summary: '짧은 시간에 실행 가능성을 설득하는 튜토리얼형 영상입니다.',
        content_category: 'education',
        edit_pace: 'fast',
        hook_summary: '결과 선공개',
        persuasion_structure: ['결과', '과정', 'CTA'],
        target_audience_guess: '초보 사용자',
      }
      : null,
  }
}

function planningSession(state: ProjectState) {
  const ready = state.planningAnswers >= 2 || Boolean(state.activeBriefVersionId)
  const planningMode = state.projectId === 'e2e-pt1-active'
    ? 'pt1'
    : ready ? 'finalize' : 'chatbot'

  return {
    planningSessionId: 'e2e-planning-session',
    planningStatus: ready ? 'READY_FOR_APPROVAL' : 'IN_PROGRESS',
    planningMode,
    clarifyingQuestions: ready
      ? []
      : [
        {
          questionId: 'audience-detail',
          slotKey: 'audience_detail',
          title: '누구에게 보여줄까요?',
          question: '이 콘텐츠를 가장 먼저 설득하고 싶은 사람은 누구인가요?',
          referenceInsight: '레퍼런스는 초보자를 명확하게 겨냥했습니다.',
          responseType: 'free_text',
          required: true,
          allowCustom: true,
          customPlaceholder: '예: 운동을 막 시작한 20대 직장인',
          reasonWhyAsked: '타깃이 명확해야 촬영 장면과 표현 수위를 정할 수 있습니다.',
        },
        {
          questionId: 'proof-detail',
          slotKey: 'proof_detail',
          title: '어떤 증거를 보여줄까요?',
          question: '시청자가 믿을 수 있도록 보여줄 수 있는 결과나 근거가 있나요?',
          referenceInsight: '레퍼런스는 과정을 빠르게 증명했습니다.',
          responseType: 'free_text',
          required: true,
          allowCustom: true,
          customPlaceholder: '예: 전후 비교, 실제 사용 장면, 수치',
          reasonWhyAsked: '촬영 가이드의 proof 장면을 만들기 위해 필요합니다.',
        },
      ],
    canonicalSlotState: {
      audience_detail: state.planningAnswers > 0 ? '초보 사용자' : null,
      proof_detail: state.planningAnswers > 1 ? '실제 사용 장면' : null,
    },
    candidateAngles: [],
    messages: [],
    planningSurface: {
      readyToFinalize: ready,
      detailGapState: {
        is_sufficient: ready,
      },
    },
    planningArtifacts: {
      ready_to_finalize: ready,
      detail_gap_state: {
        is_sufficient: ready,
      },
    },
    readyForApproval: ready,
    failure: null,
    projectStatus: state.status,
    currentStep: state.currentStep,
  }
}

function referenceTemplatePreparation(state: ProjectState, preparationId = 'e2e-reference-template-preparation') {
  return {
    preparationId,
    status: 'COMPLETED',
    projectId: uuidFor(state.projectId),
    benchmarkAnalysisId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    displayFramework: {
      scenes: [
        {
          sceneId: 'reference_scene_1',
          role: 'hook',
          subtitle: '[핵심 상황]을 바로 해결하는 방법',
          spokenTranscript: '[핵심 상황]을 바로 해결하는 방법을 보여드릴게요.',
          transition: {
            type: 'cut',
            label: '바로 다음 장면으로 전환',
            evidence: '짧은 훅 뒤에 곧바로 과정 장면으로 넘어갑니다.',
            confidence: 0.9,
          },
        },
        {
          sceneId: 'reference_scene_2',
          role: 'proof_or_demo',
          subtitle: '[핵심 소재]만 준비하면 됩니다',
          spokenTranscript: '[핵심 소재]만 준비하면 바로 따라할 수 있어요.',
          transition: {
            type: 'cut',
            label: '바로 다음 장면으로 전환',
            evidence: '같은 흐름에서 설명 장면으로 이어집니다.',
            confidence: 0.82,
          },
        },
      ],
    },
    slots: [
      {
        slotId: 'core-situation',
        label: '핵심 상황',
        guide: '새 영상에서 해결할 상황을 입력해주세요.',
        originalText: '초보자도 따라하기',
      },
      {
        slotId: 'core-material',
        label: '핵심 소재',
        guide: '새 영상에서 보여줄 소재를 입력해주세요.',
        originalText: '준비물',
      },
    ],
    sourceMappings: [],
    generationContext: {
      source: 'e2e-reference-template',
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }
}

function generationResponse(state: ProjectState, generationRequestId: string) {
  const failed = state.generationStatus === 'FAILED'
  const completed = state.generationStatus === 'COMPLETED'

  return {
    projectId: state.projectId,
    generationRequestId,
    briefVersionId: state.activeBriefVersionId ?? 'e2e-brief-version-1',
    generationStatus: state.generationStatus,
    generationMode: 'single',
    variantCount: 1,
    guideUrl: completed ? 'https://example.com/e2e-guide.pdf' : null,
    scriptUrl: completed ? 'https://example.com/e2e-script.txt' : null,
    guidePreview: completed
      ? {
        title: 'E2E 촬영 가이드',
        scenes: [
          {
            scene_no: 1,
            title: '첫 장면 - 결과 선공개',
            start_time_sec: 0,
            end_time_sec: 3,
            description: '완성 결과를 먼저 보여주며 기대감을 만듭니다.',
            visual: '완성된 결과물을 화면 중앙에 크게 보여줍니다.',
            narration: '이 방식이면 초보자도 바로 따라할 수 있어요.',
            caption: '초보자도 바로 따라하는 방법',
            planning_basis: '레퍼런스의 결과 선공개 훅을 적용했습니다.',
            reference_captures: referenceCaptures(1),
          },
          {
            scene_no: 2,
            title: '두 번째 장면 - 과정 증명',
            start_time_sec: 3,
            end_time_sec: 12,
            description: '핵심 과정을 짧은 컷으로 보여줍니다.',
            visual: '손동작과 결과 변화를 번갈아 보여줍니다.',
            narration: '핵심은 순서를 줄이고 결과를 자주 확인하는 겁니다.',
            caption: '핵심 과정만 빠르게',
            planning_basis: '짧은 증명 구간으로 이탈을 줄입니다.',
            reference_captures: referenceCaptures(2),
          },
        ],
      }
      : null,
    scriptPreview: completed
      ? 'Scene 1: 결과를 먼저 보여줍니다.\nScene 2: 과정을 짧게 증명합니다.'
      : '',
    qaSurface: null,
    generationQualityReview: null,
    variantBundle: null,
    artifacts: [],
    lastErrorCode: failed ? 'E2E_GENERATION_FAILED' : null,
    lastErrorMessage: failed ? state.failureMessage : null,
    failure: failed
      ? {
        summary: state.failureMessage,
        message: state.failureMessage,
        retryable: true,
        code: 'E2E_GENERATION_FAILED',
      }
      : null,
    projectStatus: state.status,
    currentStep: state.currentStep,
    startedAt: nowIso(),
    completedAt: completed ? nowIso() : null,
    updatedAt: nowIso(),
  }
}

@Controller()
class MockApiController {
  @Get('health')
  health() {
    return { ok: true, app: 'bukae_analyze_mock_api' }
  }

  @Get('oauth2/authorization/google')
  @Redirect()
  authorize(@Query('redirect_uri') redirectUri?: string) {
    return {
      url: redirectUri || `${ANALYZE_ORIGIN}/oauth/finalize`,
      statusCode: 302,
    }
  }

  @Post('api/v1/auth/refresh')
  refreshToken() {
    return {
      accessToken: 'e2e-access-token',
      accessExpiresIn: 3600,
      refreshToken: 'e2e-refresh-token',
      refreshExpiresIn: 86400,
      tokenType: 'Bearer',
    }
  }

  @Post('api/v1/auth/logout')
  logout() {
    return { ok: true }
  }

  @Get('api/v1/users/me')
  currentUser(
    @Headers('x-e2e-withdrawal-token') withdrawalTokenHeader?: string,
  ) {
    const token = withdrawalToken(withdrawalTokenHeader)
    if (token && revokedWithdrawalTokens.has(token)) {
      throw new HttpException('E2E access token revoked', HttpStatus.UNAUTHORIZED)
    }
    return TEST_USER
  }

  @Get('api/v1/users/me/withdrawal-check')
  withdrawalCheck(@Headers('x-e2e-withdrawal-scenario') value?: string) {
    return withdrawalCheckFixture(withdrawalScenario(value))
  }

  @Delete('api/v1/users/me')
  @HttpCode(HttpStatus.NO_CONTENT)
  withdrawal(
    @Headers('x-e2e-withdrawal-scenario') value?: string,
    @Headers('x-e2e-withdrawal-token') withdrawalTokenHeader?: string,
  ) {
    const scenario = withdrawalScenario(value)
    if (scenario !== 'allowed') {
      throw new HttpException(withdrawalCheckFixture(scenario), HttpStatus.CONFLICT)
    }
    const token = withdrawalToken(withdrawalTokenHeader)
    if (token) revokedWithdrawalTokens.add(token)
    return undefined
  }

  @Get('api/v1/user/credit/balance')
  creditBalance(@Headers('x-e2e-credit-scenario') value?: string) {
    const account = creditAccountFixture(creditScenario(value))
    return {
      balance: account.balance,
      planName: account.planName,
    }
  }

  @Get('api/v1/user/credit/account')
  async creditAccount(@Headers('x-e2e-credit-scenario') value?: string) {
    const scenario = creditScenario(value)
    if (scenario === 'error') {
      throw new HttpException('E2E credit account failure', HttpStatus.INTERNAL_SERVER_ERROR)
    }
    if (scenario === 'delayed') {
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    return creditAccountFixture(scenario)
  }

  @Get('api/v1/user/credit/quote')
  creditQuote(
    @Query('operation') operation: 'ANALYSIS' | 'GENERATION',
    @Query('durationSec') durationSecValue?: string
  ) {
    const durationSec = durationSecValue === undefined ? null : Number(durationSecValue)
    if (operation === 'ANALYSIS' && durationSec === null) {
      return {
        operation,
        durationSec: null,
        tier: 'THREE_MINUTE',
        requiredCredits: 400,
      }
    }

    if (durationSec === null) {
      throw new Error('GENERATION quote requires durationSec')
    }

    const tier = durationSec <= 60
      ? 'ONE_MINUTE'
      : durationSec <= 120
        ? 'TWO_MINUTE'
        : 'THREE_MINUTE'
    const requiredCredits = operation === 'ANALYSIS'
      ? { ONE_MINUTE: 300, TWO_MINUTE: 350, THREE_MINUTE: 400 }[tier]
      : { ONE_MINUTE: 400, TWO_MINUTE: 500, THREE_MINUTE: 600 }[tier]

    return { operation, durationSec, tier, requiredCredits }
  }

  @Get('api/v1/user/billing/transactions')
  billingTransactions(
    @Query('page') pageValue = '0',
    @Query('size') sizeValue = '20'
  ) {
    const page = Math.max(0, Number(pageValue) || 0)
    const size = Math.max(1, Number(sizeValue) || 20)
    const transactions = billingTransactionSummaries()
    const start = page * size
    const items = transactions.slice(start, start + size)
    const totalPages = Math.ceil(transactions.length / size)
    return {
      items,
      page,
      size,
      totalElements: transactions.length,
      totalPages,
      hasPrevious: page > 0,
      hasNext: start + size < transactions.length,
    }
  }

  @Get('api/v1/user/billing/transactions/:paymentTransactionId')
  billingTransaction(@Param('paymentTransactionId') paymentTransactionId: string) {
    const transaction = billingTransactionDetail(paymentTransactionId)
    if (!transaction) {
      throw new HttpException('Billing transaction not found', HttpStatus.NOT_FOUND)
    }
    return transaction
  }

  @Post('api/v1/projects')
  createProject(@Body() body?: { title?: string }) {
    const projectId = randomUUID()
    const state: ProjectState = {
      projectId,
      sourceUrl: null,
      status: 'INTAKE_READY',
      currentStep: 'CATEGORY_SELECTION',
      activeBriefVersionId: null,
      lastSummary: body?.title ?? null,
      analysisStatus: 'PENDING',
      submissionStatus: 'PENDING',
      generationStatus: 'PREPARING',
      planningAnswers: 0,
      generationRequestId: null,
      failureMessage: null,
    }
    projects.set(projectId, state)
    return projectDetail(state)
  }

  @Get('api/v1/projects/history')
  projectHistory(@Query('page') pageValue = '0', @Query('size') sizeValue = '5') {
    const page = Math.max(0, Number(pageValue) || 0)
    const size = Math.max(1, Number(sizeValue) || 5)
    return {
      items: [{
        projectId: '11111111-1111-4111-8111-111111111131',
        title: '완료 E2E 프로젝트',
        benchmarkUrl: 'https://www.youtube.com/shorts/e2e-history',
        thumbnailUrl: null,
        mainText: '완료 E2E 프로젝트',
        durationSeconds: 67,
        generationRequestId: '22222222-2222-4222-8222-222222222231',
        generationStatus: 'COMPLETED',
        createdAt: '2026-07-14T12:00:00',
        updatedAt: '2026-07-14T12:30:00',
      }],
      page,
      size,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }
  }

  @Get('api/v1/projects/:projectId')
  getProject(@Param('projectId') projectId: string) {
    return projectDetail(getOrCreateProject(projectId))
  }

  @Post('api/v1/projects/:projectId/benchmark')
  submitBenchmark(
    @Param('projectId') projectId: string,
    @Body() body?: { sourceUrl?: string }
  ) {
    const state = getOrCreateProject(projectId)
    state.sourceUrl = body?.sourceUrl ?? state.sourceUrl ?? 'https://www.youtube.com/watch?v=e2e'
    state.status = 'INTAKE_READY'
    state.currentStep = 'CATEGORY_SELECTION'
    state.submissionStatus = 'COMPLETED'
    state.analysisStatus = 'COMPLETED'

    return {
      projectId: uuidFor(projectId),
      benchmarkSubmissionId: randomUUID(),
      sourceUrl: state.sourceUrl,
      normalizedSourceUrl: state.sourceUrl,
      platformType: 'youtube',
      submissionStatus: state.submissionStatus,
      projectStatus: state.status,
      currentStep: state.currentStep,
      submittedAt: nowIso(),
    }
  }

  @Get('api/v1/projects/:projectId/benchmark-analysis')
  getBenchmarkAnalysis(@Param('projectId') projectId: string) {
    return benchmarkAnalysis(getOrCreateProject(projectId))
  }

  @Get('api/v1/projects/:projectId/benchmark-analysis/scene-transcripts')
  getSceneTranscripts(@Param('projectId') projectId: string) {
    const state = getOrCreateProject(projectId)
    const isLegacyTrackFixture = projectId === 'e2e-script-tracks-legacy'
    const isCurrentTrackFixture = !isLegacyTrackFixture
    const scenes = isLegacyTrackFixture
      ? [{
        sceneNumber: 1,
        sceneRole: 'legacy',
        timeRange: '0~3초',
        startTimeSec: 0,
        endTimeSec: 3,
        durationSec: 3,
        spokenTranscript: 'legacy scene transcript should not appear',
        displayScript: 'legacy scene transcript should not appear',
        transcriptAvailability: 'available',
      }]
      : [{
        sceneNumber: 1,
        sceneRole: 'legacy scene role kept outside the track contract',
        timeRange: '0~3초',
        startTimeSec: 0,
        endTimeSec: 3,
        durationSec: 3,
        spokenTranscript: 'legacy scene text must not be used as a fallback',
        displayScript: 'legacy scene text must not be used as a fallback',
        transcriptAvailability: 'available',
      }]

    return {
      projectId: state.projectId,
      benchmarkSubmissionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      benchmarkAnalysisId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      submissionStatus: state.submissionStatus,
      analysisStatus: state.analysisStatus,
      analysisVersion: 'e2e-v1',
      sourceUrl: state.sourceUrl ?? undefined,
      normalizedSourceUrl: state.sourceUrl ?? undefined,
      platformType: 'youtube',
      language: 'ko',
      available: true,
      unavailableReason: null,
      sceneCount: scenes.length,
      totalDurationSec: 42,
      transcriptMode: 'mixed_narration_subtitle',
      ...(isCurrentTrackFixture
        ? {
          scriptTracksVersion: 'benchmark_script_tracks.v1',
          fixedOverlays: [{
            id: 'e2e-fixed-overlay-1',
            type: 'brand',
            text: '공유 고정자막 E2E',
            firstSeenSec: 0,
            appearanceStartSecs: [0, 9],
            sourceUnitIds: ['ocr-fixed-1'],
          }],
          narrationSegments: [{
            id: 'e2e-narration-1',
            startTimeSec: 17,
            endTimeSec: 20,
            text: '나레이션 트랙 E2E 고유 문장',
            sourceUnitIds: ['speech-e2e-1'],
            confidence: 'high',
          }],
          screenTextEvents: [{
            id: 'e2e-screen-1',
            startTimeSec: 3,
            endTimeSec: 6,
            text: '화면 자막 트랙 E2E 고유 문장',
            sourceUnitIds: ['ocr-e2e-1'],
            confidence: 'medium',
          }],
        }
        : { scriptTracksVersion: null }),
      scenes,
    }
  }

  @Post('api/v1/projects/:projectId/intake')
  submitIntake(
    @Param('projectId') projectId: string,
    @Body() body?: { category?: string; payload?: Record<string, unknown> }
  ) {
    const state = getOrCreateProject(projectId)
    state.status = 'PLANNING_IN_PROGRESS'
    state.currentStep = 'PLANNING'

    return {
      projectId: uuidFor(projectId),
      intakeSubmissionId: randomUUID(),
      versionNo: 1,
      category: body?.category ?? 'education',
      intakeStatus: 'SUBMITTED',
      rawFormPayload: body?.payload ?? {},
      normalizedFormPayload: body?.payload ?? {},
      productFactSheet: {
        coreMaterial: body?.payload?.coreMaterial ?? 'E2E 핵심 주제',
      },
      projectStatus: state.status,
      currentStep: state.currentStep,
      submittedAt: nowIso(),
    }
  }

  @Get('api/v1/projects/:projectId/planning')
  getPlanning(@Param('projectId') projectId: string) {
    return planningSession(getOrCreateProject(projectId))
  }

  @Post('api/v1/projects/:projectId/planning/reference-template/preparations')
  startReferenceTemplatePreparation(@Param('projectId') projectId: string) {
    return referenceTemplatePreparation(getOrCreateProject(projectId))
  }

  @Get('api/v1/projects/:projectId/planning/reference-template/preparations/:preparationId')
  getReferenceTemplatePreparation(
    @Param('projectId') projectId: string,
    @Param('preparationId') preparationId: string
  ) {
    return referenceTemplatePreparation(getOrCreateProject(projectId), preparationId)
  }

  @Post('api/v1/projects/:projectId/planning/messages')
  postPlanningMessage(
    @Param('projectId') projectId: string,
    @Body() body?: { messageType?: string }
  ) {
    const state = getOrCreateProject(projectId)
    state.status = 'PLANNING_IN_PROGRESS'
    state.currentStep = 'PLANNING'

    if (body?.messageType === 'finalize_planning') {
      state.status = 'BRIEF_APPROVED'
      state.currentStep = 'GENERATION'
      state.activeBriefVersionId = 'e2e-brief-version-1'
      state.lastSummary = 'E2E mock API가 만든 최종 기획안입니다.'
    } else {
      state.planningAnswers += 1
    }

    return planningSession(state)
  }

  @Post('api/v1/projects/:projectId/generations')
  startGeneration(@Param('projectId') projectId: string) {
    const state = getOrCreateProject(projectId)
    state.status = 'GENERATION_COMPLETED'
    state.currentStep = 'GENERATION'
    state.activeBriefVersionId = state.activeBriefVersionId ?? 'e2e-brief-version-1'
    state.generationStatus = 'COMPLETED'
    state.generationRequestId = state.generationRequestId ?? randomUUID()
    return generationResponse(state, state.generationRequestId)
  }

  @Get('api/v1/projects/:projectId/generations/:generationRequestId')
  getGeneration(
    @Param('projectId') projectId: string,
    @Param('generationRequestId') generationRequestId: string
  ) {
    const state = getOrCreateProject(projectId)
    state.generationRequestId = generationRequestId
    return generationResponse(state, generationRequestId)
  }
}

@Module({
  controllers: [MockApiController],
})
class MockApiModule {}

async function bootstrap() {
  const app = await NestFactory.create(MockApiModule, { cors: { origin: ANALYZE_ORIGIN } })
  await app.listen(PORT, '127.0.0.1')
  Logger.log(`listening on http://127.0.0.1:${PORT}`, 'BukaeMockApi')
}

void bootstrap()
