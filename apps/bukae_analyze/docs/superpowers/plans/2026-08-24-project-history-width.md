# 내 프로젝트 페이지 폭 확장 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 넓은 화면에서 내 프로젝트 카드 그리드가 가용 폭을 사용하게 한다.

**Architecture:** 프로젝트 라우트의 콘텐츠 컨테이너에서 최대 폭 제한만 제거한다. 기존 좌우 패딩과 하위 `ProjectHistoryList` 그리드는 그대로 둔다.

**Tech Stack:** Next.js 16, React, Tailwind CSS, Vitest, TypeScript

## Global Constraints

- `max-w-[1296px]`만 제거하고 기존 `px-8` 반응형 여백은 유지한다.
- Webpack 경로로 분석 앱 TypeScript 검사를 실행한다.

---

### Task 1: 프로젝트 라우트 폭 제한 제거

**Files:**
- Modify: `apps/bukae_analyze/app/(shell)/projects/page.tsx:15`
- Test: `apps/bukae_analyze/app/(shell)/projects/page.test.ts`

**Interfaces:**
- Consumes: 페이지 컨테이너의 Tailwind className
- Produces: 최대 폭 제한 없는 전체 폭 콘텐츠 컨테이너

- [ ] **Step 1: 기존 제한을 확인한다**

Run: `rg -n "max-w-\[1296px\]" 'apps/bukae_analyze/app/(shell)/projects/page.tsx'`

Expected: 페이지 컨테이너 한 곳이 일치한다.

- [ ] **Step 2: 최소 구현을 적용한다**

```tsx
<div className="w-full min-h-dvh flex-1 space-y-8 px-8 pb-8 pt-10">
```

- [ ] **Step 3: 회귀 검증을 실행한다**

Run: `pnpm --filter bukae_analyze exec vitest run 'app/(shell)/projects/page.test.ts' && pnpm --filter bukae_analyze typecheck`

Expected: 프로젝트 페이지 테스트와 TypeScript 검사가 성공한다.

- [ ] **Step 4: 커밋한다**

```bash
git add 'apps/bukae_analyze/app/(shell)/projects/page.tsx' 'apps/bukae_analyze/app/(shell)/projects/page.test.ts'
git commit -m "[analyze] fix: 프로젝트 페이지 폭 제한 완화"
```
