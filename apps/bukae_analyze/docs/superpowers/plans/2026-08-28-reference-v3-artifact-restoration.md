# Reference V3 Artifact Restoration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** V3 기본 분석을 유지하면서 기존 대화형 프롬프트와 PDF 리포트 기능, 크레딧 unlock 흐름을 복구한다.

**Architecture:** Backend의 기존 artifact unlock API와 응답 entitlement를 재사용한다. Frontend의 기존 sidebar/PDF 생성 경계를 복구하고, 프롬프트·리포트 projection만 V3 필드에 맞게 바꾼다.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, Vitest, `@react-pdf/renderer`

## Global Constraints

- V3 `style`, `overallStyle`, `exportPrompt`를 되살리지 않는다.
- 공통분석과 Backend/AI 계약은 변경하지 않는다.
- 기존 200/100 크레딧 정책과 unlock API를 유지한다.
- 검증 빌드는 Webpack 경로를 사용한다.

---

### Task 1: Artifact unlock 계약 복구

**Files:**
- Modify: `apps/bukae_analyze/lib/types/api/referenceIntelligence.ts`
- Modify: `apps/bukae_analyze/lib/services/endpoints.ts`
- Modify: `apps/bukae_analyze/lib/services/referenceIntelligence.ts`
- Test: `apps/bukae_analyze/lib/services/referenceIntelligence.test.ts`

**Interfaces:**
- Produces: `ReferenceArtifactType`, `ReferenceArtifactUnlockResponseDto`, `unlockReferenceArtifact(referenceAnalysisId, artifactType)`

- [ ] 기존 artifact unlock 타입과 endpoint의 회귀 테스트를 V3 fixture로 복구한다.
- [ ] 테스트 실패를 확인한다.
- [ ] Backend에 남아 있는 `/api/v1/reference-analyses/{id}/artifacts/unlock` 계약만 복구한다.
- [ ] focused test를 통과시킨다.

### Task 2: V3 대화형 프롬프트 복구

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts`
- Test: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.test.ts`

**Interfaces:**
- Consumes: V3 `videoSummary`, `transcriptSegments`, `scenes`, `frameworkStages`
- Produces: `createReferencePromptProjection`, `buildInteractiveReferencePrompt`, `copyPromptText`

- [ ] V3 요약·단계·통합 해석·영상 근거·장면을 모두 보존하는 projection 테스트를 작성한다.
- [ ] 기존 대화형 5단계 프롬프트가 생성되고 단순 해석 복사가 아님을 실패로 확인한다.
- [ ] 기존 대화 규칙을 복구하고 내부 분석 근거만 V3로 교체한다.
- [ ] focused test를 통과시킨다.

### Task 3: V3 PDF 리포트 복구

**Files:**
- Create: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts`
- Create: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.tsx`
- Create: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx`
- Test: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts`
- Test: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx`

**Interfaces:**
- Produces: `ReferenceReportInput`, `validateReferenceReportInput`, `buildReferenceReportSections`, `createReferenceReportBlob`

- [ ] V3 리포트 section mapping과 입력 검증 테스트를 복구한다.
- [ ] PDF adapter 테스트를 복구한다.
- [ ] 요약·대사·프레임워크·통합 해석·영상 근거·장면 근거 PDF를 구현한다.
- [ ] focused tests를 통과시킨다.

### Task 4: Sidebar와 페이지 연결 복구

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceActionSidebar.tsx`
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx`
- Test: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx`
- Test: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts`

**Interfaces:**
- Consumes: `promptUnlocked`, `reportUnlocked`, `reportInput`, V3 prompt projection
- Produces: 기존 프롬프트 modal, report PDF preview/download panel, entitlement 갱신

- [ ] 기존 버튼·확인 modal·unlock·download 테스트를 V3 입력으로 복구한다.
- [ ] `ReferenceIntelligencePage`가 status entitlement와 V3 result를 sidebar에 전달하도록 복구한다.
- [ ] focused tests를 통과시킨다.

### Task 5: 최종 검증과 커밋

**Files:**
- Modify: 위 Task의 파일만

- [ ] 관련 Vitest 전체를 실행한다.
- [ ] `pnpm lint --filter bukae_analyze`를 실행한다.
- [ ] `pnpm typecheck --filter bukae_analyze`를 실행한다.
- [ ] `pnpm --filter bukae_analyze exec next build --webpack`을 실행한다.
- [ ] 의도한 파일만 stage하고 `[analyze] fix: V3 프롬프트와 리포트 복구`로 커밋한다.

