# Home Platform Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace small supported-platform links with readable responsive platform cards on the home page.

**Architecture:** Keep card markup, official URLs, and Google attribution inside `AnalyzeHomeBenchmarkSubmission`, where the current platform area already lives. Reuse existing platform SVG components and preserve the reference-submission modal contract.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, Vitest, Testing Library.

## Global Constraints

- Retain official YouTube, Instagram, and TikTok URLs and open them in a new tab.
- Desktop shows three equal platform cards in one row; mobile stacks cards vertically.
- Keep `POWERED BY Google G GEMINI` below cards, right aligned on desktop and centered on mobile.
- Preserve reference submission and disabled common-analysis button behavior.
- Add no dependency, backend call, or new navigation behavior.

---

### Task 1: Render responsive supported-platform cards

**Files:**
- Create: `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.test.ts`
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.tsx:28-72`

**Interfaces:**
- Consumes: existing platform icon components and `ReferenceSubmissionModal` props.
- Produces: same `AnalyzeHomeBenchmarkSubmission()` API with visible external platform cards.

- [ ] **Step 1: Write failing platform-card test**

```ts
expect(screen.getByText('SUPPORTED PLATFORMS')).toBeTruthy()
expect(screen.getByRole('link', { name: 'YouTube Shorts' }).getAttribute('href')).toBe('https://www.youtube.com')
expect(screen.getByRole('link', { name: 'Instagram Reels' }).getAttribute('href')).toBe('https://www.instagram.com')
expect(screen.getByRole('link', { name: 'TikTok Shorts' }).getAttribute('href')).toBe('https://www.tiktok.com')
```

- [ ] **Step 2: Run focused test to verify failure**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeBenchmarkSubmission.test.ts`

Expected: FAIL because card heading and test file do not exist.

- [ ] **Step 3: Replace inline links with card group**

```tsx
<section aria-label="지원 플랫폼" className="w-full max-w-[640px]">
  <p className="mb-3 text-center font-12-md tracking-[0.14em] text-white/45">SUPPORTED PLATFORMS</p>
  <div className="grid gap-2 sm:grid-cols-3">
    <a href="https://www.youtube.com" target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-13-md text-white/75 transition-colors hover:border-highlight/50 hover:bg-highlight/10 hover:text-white"><YouTubeShortsIcon className="size-5" />YouTube Shorts</a>
    <a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-13-md text-white/75 transition-colors hover:border-highlight/50 hover:bg-highlight/10 hover:text-white"><InstagramIcon className="size-5" />Instagram Reels</a>
    <a href="https://www.tiktok.com" target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-13-md text-white/75 transition-colors hover:border-highlight/50 hover:bg-highlight/10 hover:text-white"><TikTokIcon className="size-5" />TikTok Shorts</a>
  </div>
  <div className="mt-3 flex justify-center sm:justify-end">
    <span className="inline-flex items-center gap-3 whitespace-nowrap font-12-md text-white/45"><span className="text-white/35">POWERED BY</span><GoogleMark />GEMINI</span>
  </div>
</section>
```

- [ ] **Step 4: Run test and typecheck**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeBenchmarkSubmission.test.ts && pnpm --filter bukae_analyze typecheck`

Expected: both commands exit `0`.

### Task 2: Verify mobile and desktop presentation

**Files:**
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.tsx`
- Test: `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.test.ts`

- [ ] **Step 1: Inspect browser at `375px` and `1440px`**

Run: use browser screenshots at both viewports.

Expected: cards are vertical at `375px`, one row at `1440px`, and no horizontal overflow occurs.

- [ ] **Step 2: Run focused verification**

Run: `pnpm --filter bukae_analyze exec vitest run app/_components/AnalyzeHomeBenchmarkSubmission.test.ts && pnpm --filter bukae_analyze typecheck`

Expected: both commands exit `0`.

- [ ] **Step 3: Commit focused change**

```bash
git add apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.tsx apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.test.ts
git commit -m "[analyze] feat: 홈 지원 플랫폼 카드 추가"
```
