# Project History Embedded Card Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 레퍼런스 목록 카드에 지연 로드되는 공식 플랫폼 임베드를 배경으로 표시한다.

**Architecture:** 레퍼런스 카드만 별도 배경 컴포넌트로 처리한다. IntersectionObserver가 카드가 화면 근처에 진입한 뒤 iframe src를 설정하며, 기존 링크 오버레이가 상호작용을 계속 처리한다.

**Tech Stack:** React, Next.js, TypeScript, IntersectionObserver, Vitest

## Global Constraints

- 자동재생하지 않는다.
- API 계약을 변경하지 않는다.
- 프로젝트·공통 분석 카드는 기존 렌더링을 유지한다.

---

### Task 1: 지연 로드 임베드 배경

**Files:**
- Modify: `apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.tsx`
- Test: `apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.test.ts`

- [ ] **Step 1: 레퍼런스 카드의 iframe URL과 지연 로드를 테스트한다.**
- [ ] **Step 2: `getOfficialEmbedUrl`과 `IntersectionObserver`를 사용해 iframe src를 지연 설정한다.**
- [ ] **Step 3: 관련 Vitest와 타입체크를 실행한다.**
- [ ] **Step 4: 구현 파일과 테스트를 커밋한다.**
