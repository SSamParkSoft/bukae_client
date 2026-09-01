# Animated framework disclosures

## Goal

Replace the two native framework-card disclosures in `ReferenceIndividualView` with controlled, accessible buttons and Framer Motion content regions. Both `연출 해석` and `사용된 장면 해석` remain default closed, independent for every stage and section, and retain all current content, ordering, classes, API/domain types, and data behavior.

## Existing pattern to reuse

- `features/referenceIntelligence/ui/ReferenceSubmissionForm.tsx:86-105` already uses the required project pattern: a native `button` with `aria-expanded`, `AnimatePresence initial={false}`, `motion.div`, `height: 0` to `'auto'`, `opacity`, an `easeOut` transition, and `useReducedMotion` duration zero.
- `features/referenceIntelligence/ui/ReferenceIndividualView.tsx:55-70` and `:71-115` are the two current native `details` blocks. The Framer Motion replacement must preserve their summary content, ChevronDown icon, and content classes in place.

## Implementation checklist

- [ ] `features/referenceIntelligence/ui/ReferenceIndividualView.tsx`
  - Import `AnimatePresence`, `motion`, and `useReducedMotion` from `framer-motion`.
  - Add component-local open-state keyed by both `stage.id` and disclosure kind (`directing` / `scenes`), plus a local toggle callback. Initial state is empty/closed, so every stage/section starts closed and toggles independently.
  - Replace each native `details`/`summary` with a `button type="button"` using the existing summary classes, `aria-expanded`, and a deterministic `aria-controls` ID incorporating the stage ID and disclosure kind. Give the content wrapper the matching `id`.
  - Keep the current `연출 해석` text, `ChevronDown`, integrated interpretation, vertical evidence cards, evidence labels/times/observations, and current order exactly. Keep the current `사용된 장면 해석` text, ChevronDown, scene list, and order exactly.
  - Wrap each conditionally mounted content region in `AnimatePresence initial={false}` and a `motion.div` with `className="overflow-hidden"`, `initial={{ height: 0, opacity: 0, y: -4 }}`, `animate={{ height: 'auto', opacity: 1, y: 0 }}`, and matching reverse `exit`.
  - Use `transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }}`. With `useReducedMotion() === true`, use no perceptible movement (`initial={false}`, no movement exit variant) while preserving mounting and button semantics.
  - Do not add a component abstraction, dependency, API/type change, or page-level state. Do not change `onSeek`, script rendering, scene/evidence values, or card styles.

- [ ] `features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`
  - Mock Framer Motion with the established local pattern: passthrough `AnimatePresence`, passthrough motion elements that retain props, and controllable `useReducedMotion`.
  - Assert both disclosure buttons are default closed (`aria-expanded="false"`) and their conditional content is not mounted.
  - Assert opening `연출 해석` mounts only its region, exposes `integratedInterpretation` and the existing evidence cards, gives the button `aria-controls` matching the region ID, and supplies motion `initial`/`animate`/`exit`/`transition` values for height, opacity, y, and 0.2 seconds.
  - Assert closing it unmounts the content; assert `사용된 장면 해석` remains independent, opens its existing scene content, then can coexist with an open directing section.
  - Assert reduced-motion mode renders the same semantic content with zero-duration/no-motion wrapper props.
  - Preserve existing role, evidence-card, script, role-header, and scene assertions; revise only assertions that currently depend on native `details.open`.

## Verification

1. `pnpm exec vitest run --exclude '**/.worktrees/**' features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`
2. `pnpm lint`
3. `pnpm typecheck`
4. `git diff --check`

## Risks and guardrails

- Native `details` cannot retain exit content for animation; controlled button state and conditional mounting are required.
- State keys must include stage ID and disclosure kind; a shared boolean would incorrectly synchronize cards or sections.
- Button semantics must include `type="button"`, `aria-expanded`, and `aria-controls`; icon rotation must derive from the same open state.
- The animated wrapper must be `overflow-hidden`, or height animation can show content outside the collapsed region.
- Existing untracked workspace paths are not part of this change and must not be read, modified, staged, or committed.
