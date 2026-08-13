# Home Hero Mobile Responsive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the home header and animated BUKAE hero on one usable mobile layout without horizontal overflow.

**Architecture:** Limit responsive behavior to existing Tailwind classes in `Header` and `AnalyzeHomeHeroCopy`. Desktop classes remain the default; mobile overrides only reduce spacing and visual scale.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, Framer Motion, Vitest, Testing Library.

## Global Constraints

- At `375px`, header controls and all animated wordmark stages remain on one row with no horizontal overflow.
- Preserve desktop header composition, hero sequence, active-letter treatment, and timing.
- Keep existing chat, feedback, profile, login, CTA, footer, and backend behavior unchanged.
- Add no dependency and no mobile-only sequence.

---

### Task 1: Make header controls compact below the `sm` breakpoint

**Files:**
- Modify: `apps/bukae_analyze/app/(shell)/_components/Header.tsx:113-142`
- Test: `apps/bukae_analyze/app/(shell)/_components/Header.test.ts:38-105`

**Interfaces:**
- Consumes: existing `Header` props and `HomeNavigationGuardLink`.
- Produces: same `Header` API with mobile-first spacing classes.

- [ ] **Step 1: Add failing class assertions**

```ts
expect(screen.getByRole('link', { name: '로그인' }).className).toContain('px-2')
```

- [ ] **Step 2: Run focused header test**

Run: `pnpm --filter bukae_analyze exec vitest run "app/(shell)/_components/Header.test.ts"`

Expected: FAIL because the login link has `px-4` only.

- [ ] **Step 3: Apply mobile spacing classes**

```tsx
<header className="relative z-50 flex w-full shrink-0 items-center justify-between px-5 sm:px-18">
  {/* Existing content */}
</header>

<div className="flex items-center gap-2 sm:gap-3">
  {/* Existing controls */}
</div>

<Link className="rounded-full px-2 py-2 text-sm font-regular text-white hover:bg-white/10 sm:px-4">
  로그인
</Link>
```

- [ ] **Step 4: Run focused header test**

Run: `pnpm --filter bukae_analyze exec vitest run "app/(shell)/_components/Header.test.ts"`

Expected: PASS.

### Task 2: Scale the animated logo wordmark for mobile

**Files:**
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.tsx:52-86`
- Test: `apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.test.ts:22-57`

**Interfaces:**
- Consumes: existing `STAGES`, `LETTERS`, and Framer Motion transitions.
- Produces: same `AnalyzeHomeHeroCopy()` output with responsive symbol, gap, and wordmark sizing.

- [ ] **Step 1: Add a failing mobile-class assertion**

```ts
expect(screen.getByTestId('bukae-hero-wordmark').className).toContain('text-[clamp(30px,10vw,44px)]')
```

- [ ] **Step 2: Run focused hero test**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeHeroCopy.test.ts`

Expected: FAIL because the wordmark only has inline font-size styling.

- [ ] **Step 3: Add mobile-first visual sizing**

```tsx
<div className="flex items-center gap-4 sm:gap-[0.96em]">
  <Image className="h-12 w-auto shrink-0 sm:h-[clamp(62px,8.3vw,160px)]" />
  <p className="text-[clamp(30px,10vw,44px)] font-extralight leading-none tracking-[-0.04em] text-white sm:text-[clamp(44px,6.25vw,120px)]">
    {/* Existing animated letters */}
  </p>
</div>
```

- [ ] **Step 4: Run focused hero test and typecheck**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeHeroCopy.test.ts && pnpm --filter bukae_analyze typecheck`

Expected: both commands exit `0`.

### Task 3: Verify mobile layout in browser and commit

**Files:**
- Modify: `apps/bukae_analyze/app/(shell)/_components/Header.tsx`
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.tsx`
- Test: `apps/bukae_analyze/app/(shell)/_components/Header.test.ts`
- Test: `apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.test.ts`

- [ ] **Step 1: Run browser check at `375px`**

Run: `browse goto http://localhost:3002/`, `browse viewport 375x812`, then inspect `document.documentElement.scrollWidth > window.innerWidth`.

Expected: `false` for the header and every wordmark stage.

- [ ] **Step 2: Run all focused tests**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeHeroCopy.test.ts "app/(shell)/_components/Header.test.ts" && pnpm --filter bukae_analyze typecheck`

Expected: both commands exit `0`.

- [ ] **Step 3: Commit focused changes**

```bash
git add apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.tsx apps/bukae_analyze/app/_components/AnalyzeHomeHeroCopy.test.ts "apps/bukae_analyze/app/(shell)/_components/Header.tsx" "apps/bukae_analyze/app/(shell)/_components/Header.test.ts"
git commit -m "[analyze] fix: 홈 모바일 반응형 조정"
```
