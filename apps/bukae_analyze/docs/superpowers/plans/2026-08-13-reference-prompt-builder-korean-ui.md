# Reference Prompt Builder Korean UI — Combined Implementation Plan

Task: `reference-prompt-builder-korean-ui-20260813`
Mode: cross-repo implementation plan only; no product code, git, PR, deploy, SQL, or runtime mutation.

## Evidence and scope

- Frontend advisor: `/Users/phw/bukae_client/apps/bukae_analyze/.bukae-memory/ram/reference-prompt-builder-korean-ui-20260813/advisor-context.md`
- AI immutable advisor: `/Users/phw/bukae-ai/.bukae-memory/ram/reference-prompt-builder-korean-ui-20260813/advisor-context-final.md`, SHA-256 `45b47b0a676d93f44223f09eb93ebc2774538cf05c51e3fb4e6905fbb200c3c3`
- Backend: excluded; no API, schema, persistence, SQL, or lifecycle change.
- Main review required because AI producer contract and Frontend public UI projection cross repositories.

## AI Lead exact contract

The audited `REFERENCE_ANALYSIS_PROMPT` already broadly instructs all required text to be nonblank Korean; the defect is mechanical enforcement. Keep that instruction and do not change global `_require_text`.

Ownership:

- Predicate/diagnostic: `src/platform/reference_intelligence/contracts.py::_require_korean_narrative`, `ReferenceIntelligenceContractError`
- Named call site: `src/platform/reference_intelligence/contracts.py::build_reference_analysis_result`
- Repair instruction: `src/platform/benchmark/prompts/reference_analysis_prompt.py::build_reference_analysis_korean_repair_instruction`
- Retry: `src/platform/benchmark/engines/gemini_direct_engine.py::GeminiDirectBenchmarkAnalysisEngine._run_reference_single_call`, attempt 2
- Tests: `tests/test_reference_analysis_single_call.py::ReferenceAnalysisContractTest`

Named allowlist only: `videoSummary.content`, `videoSummary.flow`, `videoSummary.threeLineSummary[0..2]`, `frameworkStages[*].name`, `frameworkStages[*].contentSummary`, and six `overallStyle` fields. NFKC-normalize and trim; require at least one Hangul syllable U+AC00–U+D7A3. Mixed Hangul with English abbreviations, numbers, proper nouns, and punctuation is allowed. Whitespace/punctuation-only and English-only values are rejected with `validation_rule=KOREAN_NARRATIVE_REQUIRED`, `expected_category=KO_NARRATIVE`, and a safe allowlisted `validation_path`. Raw rejected text is never included in diagnostics, logs, or repair prompts.

Repair groups are `SUMMARY`, `FRAMEWORK`, and `OVERALL_STYLE`. Attempt 1 language failure adds exactly one group-safe repair instruction to attempt 2; attempt 2 failure preserves existing terminal behavior. The rule does not apply to stage.role, style observations, transcript text, exportPrompt, IDs, or the outer envelope. Canonical validation occurs before envelope wrapping; Frontend receives only parsed public `ReferenceAnalysisResponse(status=COMPLETED, result!=null).result`. Common-result Korean producer guarantee is excluded.

## Frontend exact slice

- `features/referenceIntelligence/ui/ReferenceIndividualView.tsx`: keep the display projection separate from the builder projection. Remove only stage role, style role/intensity, and exportPrompt; preserve existing transcript text and style observation descriptions; map labels to Korean.
- `features/referenceIntelligence/ui/ReferenceCommonView.tsx`: Frontend-only audit; hide role-like technical identifiers and preserve allowed narrative projection; schema unchanged.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx`: expose action only for parsed public `status=COMPLETED` with non-null result; pass explicit projection; do not require outer envelope/identity/schema or alter polling.
- `features/referenceIntelligence/ui/ReferenceActionSidebar.tsx`: rename action to `프롬프트 만들기`; accept only the narrow builder projection, show the local dialog and copy action; no prompt API.
- `features/referenceIntelligence/lib/prompt.ts` or new adjacent pure builder module: deterministic Korean builder and clipboard helper.
- Tests: `ReferenceIndividualView.test.ts`, `ReferenceCommonView.test.ts`, `ReferenceActionSidebar.test.tsx`, `ReferenceIntelligencePage.test.ts`, plus pure builder tests.

## Local prompt contract

The builder accepts only a completed parsed public result's narrow builder projection: `videoSummary.content`, `videoSummary.flow`, `videoSummary.threeLineSummary`, framework stage `name`/`contentSummary`, and the six `overallStyle` fields. It never receives raw DTO envelopes, model output, source URL, transcript text, style objects/descriptions, exportPrompt, technical fields, identities, timestamps, or schema transport. This is separate from the analysis display projection, which preserves transcript text and style observation descriptions while removing only the explicitly prohibited technical fields and exportPrompt. The prompt begins with exactly eight checklist items: video topic, target audience, core message, duration, cast/shooting environment, tone/mood, required elements, excluded elements. It instructs exactly one question at a time, `[x]` completed and `[ ]` remaining, clarification only for the current ambiguous item, and final generation only after all items complete.

Dialogue progression is derived from `videoSummary.flow` and framework stage name/contentSummary. The final deliverable must generate original full dialogue and segment dialogue, plus concept, scene order, composition/camera/shooting, editing rhythm/transitions, captions/graphics, BGM/SFX, emotional arc, and shooting checklist. It applies reference structure/techniques without copying source wording/content or transcript text.

## TDD and verification after execute approval

AI tests: mixed-language acceptance, English-only/whitespace/punctuation rejection, exact rule/category/path, raw-value redaction, unchanged global/unlisted fields, one repair instruction/group mapping, attempt-2 selection, terminal retry failure, and schema/order regression; then AI full gate.

Frontend tests: the display view keeps transcript text and allowed style descriptions while technical role/style/intensity, role-like common identifiers, and exportPrompt do not render; the builder/sidebar projection and generated prompt contain no transcript text or style object/description. Korean labels render; completion gate is exact; no prompt API call occurs; dialog/checklist/question/final-output and original full/segment dialogue rules are present.

Commands: focused Vitest; `pnpm --filter bukae_analyze lint`; `pnpm --filter bukae_analyze typecheck`; `pnpm --filter bukae_analyze exec next build --webpack`; `git diff --check`; manual individual/common completed-view and popup copy smoke. No implementation before Main approval and new execute approval.

## Acceptance and risks

Newly generated individual narratives satisfy the Korean contract, existing response keys/exportPrompt remain unchanged, exportPrompt is absent from UI, prohibited technical metadata is not rendered, existing transcript/style descriptions remain visible, and prompt creation is local. Existing persisted English text is only projection-filtered until regeneration. Global validator expansion, raw-value leakage into the builder, common producer scope expansion, Backend participation, and outer-envelope coupling are prohibited.
