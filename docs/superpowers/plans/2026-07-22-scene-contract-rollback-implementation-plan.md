# Scene Contract Rollback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore the previous scene-based analysis/planning/filming-guide contract across AI, Backend, and Frontend, then reintroduce only a non-fatal 10-second scene-duration preference.

**Architecture:** Revert the merged feature at each repository's natural commit boundary while preserving later unrelated fixes. AI remains authoritative for scene timing: 7–13 seconds becomes one-repair quality guidance, while ordered full-timeline coverage remains the mandatory contract. Backend and Frontend return to the previous `scenes[]` contract and stop consuming independent script tracks.

**Tech Stack:** Python 3.11, Gemini structured output, unittest, Spring Boot/Java/Gradle, Next.js 16/TypeScript/Vitest/Playwright.

## Global Constraints

- Target scene duration is approximately 10 seconds; recommended range is 7–13 seconds.
- A scene outside 7–13 seconds triggers exactly one Gemini repair request.
- Duration and scene count alone must never fail an otherwise valid analysis.
- Mandatory validation: finite forward time ranges, source start/end coverage, chronological order, no internal gaps, and no overlaps.
- Preserve unrelated failure-summary, refund, credit, modal, pricing, settings, and project-history fixes.
- No DB changes, migrations, dependency additions, or production deployment.
- Do not deploy Frontend.
- Do not bind, reuse, or stop port 3002. Mock E2E may use only 3302 and 4410.
- Do not add sentence-level or independent narration/subtitle script-track behavior.

---

### Task 1: Revert the AI Feature Merge

**Repository:** `/Users/phw/bukae-ai`

**Files:**
- Revert merge: `58fba5df52c6ffbbf6fb96c668394d99732eacdd`
- Restored baseline tree: `b5a6bd3122d05a450066d1e115715278ad7a6a32`

**Interfaces:**
- Consumes: current AI `main` at `58fba5d` with clean worktree.
- Produces: previous `benchmark_scene_transcripts.v1` scene contract without `benchmark_script_tracks.v1`, role-based scene replacement, or reference `sourceSceneIds` split/merge.

- [ ] **Step 1: Confirm the exact clean rollback boundary**

```bash
git status --short --branch
git show --no-patch --format='%H %P %s' 58fba5d
```

Expected: clean `main`; first parent is `b5a6bd3`, second parent is `8117089`.

- [ ] **Step 2: Revert the merge through its first parent**

```bash
git revert -m 1 --no-edit 58fba5d
```

Expected: one revert commit; no conflict. If conflict occurs, run `git revert --abort` and report blocked rather than resolving by guessing.

- [ ] **Step 3: Verify complete feature removal**

```bash
git diff --exit-code b5a6bd3 HEAD
rg -n 'benchmark_script_tracks.v1|sourceSceneIds|sceneAdaptationDrafts contains an unknown source scene' src tests
```

Expected: production/test tree equals the pre-feature baseline; no independent script-track or strict split/merge source-ID path remains.

- [ ] **Step 4: Run the restored focused baseline tests**

```bash
./venv/bin/python -m unittest \
  tests.test_gemini_frontend_analysis_normalizer \
  tests.test_reference_template \
  tests.test_reference_transfer \
  tests.test_benchmark_transcript_extraction
```

Expected: PASS.

---

### Task 2: Add Non-Fatal Scene Duration Guidance

**Repository:** `/Users/phw/bukae-ai`

**Files:**
- Modify: `src/platform/benchmark/normalizers/gemini_frontend_analysis.py`
- Modify: `src/platform/benchmark/engines/gemini_direct_engine.py`
- Modify: `src/platform/benchmark/prompts/gemini_direct_analysis_prompt.py`
- Modify: `docs/architecture/benchmark-analysis-runtime.md`
- Test: `tests/test_gemini_frontend_analysis_normalizer.py`
- Test: `tests/test_gemini_direct_engine_repair_loop.py`

**Interfaces:**
- Consumes: `BenchmarkSceneValidationResult`, `BenchmarkSceneValidationIssue`, `validate_gemini_frontend_analysis_scene_contract`, and `_repair_analysis_payload_if_needed` restored by Task 1.
- Produces: fatal `issues`, advisory `quality_issues`, and one-repair engine behavior. Public Backend payload remains unchanged.

- [ ] **Step 1: Write failing validator regressions**

Add focused tests proving these exact outcomes:

```python
def test_scene_duration_outside_recommended_range_is_quality_issue_not_fatal():
    payload = _sample_payload()
    payload['normalized_analysis_tabs']['source']['metadata']['duration_sec'] = 25.0
    payload['normalized_analysis_tabs']['structure']['scenes'] = [
        _scene_fixture(scene_number=1, start_time_sec=0.0, end_time_sec=15.0, duration_sec=15.0),
        _scene_fixture(scene_number=2, start_time_sec=15.0, end_time_sec=25.0, duration_sec=10.0),
    ]
    result = validate_gemini_frontend_analysis_scene_contract(
        payload,
        source_url='https://example.com/video',
        source_duration_sec=25.0,
    )
    self.assertTrue(result.passed)
    self.assertEqual([issue.kind for issue in result.issues], [])
    self.assertIn('scene_duration', [issue.kind for issue in result.quality_issues])

def test_overlapping_scene_ranges_are_fatal():
    payload = _sample_payload()
    payload['normalized_analysis_tabs']['source']['metadata']['duration_sec'] = 20.0
    payload['normalized_analysis_tabs']['structure']['scenes'] = [
        _scene_fixture(scene_number=1, start_time_sec=0.0, end_time_sec=10.0, duration_sec=10.0),
        _scene_fixture(scene_number=2, start_time_sec=9.0, end_time_sec=20.0, duration_sec=11.0),
    ]
    result = validate_gemini_frontend_analysis_scene_contract(
        payload,
        source_url='https://example.com/video',
        source_duration_sec=20.0,
    )
    self.assertFalse(result.passed)
    self.assertIn('timeline_overlap', [issue.kind for issue in result.issues])
```

- [ ] **Step 2: Run the new validator tests and confirm failure**

```bash
./venv/bin/python -m unittest \
  tests.test_gemini_frontend_analysis_normalizer.GeminiFrontendAnalysisNormalizerTest.test_scene_duration_outside_recommended_range_is_quality_issue_not_fatal \
  tests.test_gemini_frontend_analysis_normalizer.GeminiFrontendAnalysisNormalizerTest.test_overlapping_scene_ranges_are_fatal
```

Expected: FAIL because `quality_issues` and `timeline_overlap` do not exist yet.

- [ ] **Step 3: Separate mandatory issues from quality guidance**

Implement the result shape and constants without adding a new abstraction layer:

```python
_SCENE_TARGET_DURATION_SEC = 10.0
_SCENE_RECOMMENDED_MIN_DURATION_SEC = 7.0
_SCENE_RECOMMENDED_MAX_DURATION_SEC = 13.0

@dataclass(frozen=True)
class BenchmarkSceneValidationResult:
    passed: bool
    duration_sec: float
    first_start_time_sec: float
    last_end_time_sec: float
    issues: tuple[BenchmarkSceneValidationIssue, ...]
    quality_issues: tuple[BenchmarkSceneValidationIssue, ...] = ()
```

Keep coverage start/end, invalid order, gaps, overlaps, and invalid finite ranges in `issues`. Move `scene_count`, `scene_duration`, and `dense_scene` to `quality_issues`. Generate `scene_duration` quality issues for durations below 7 seconds or above 13 seconds, with `expected_time_sec=10.0`. Set `passed=not issues`.

- [ ] **Step 4: Run validator coverage**

```bash
./venv/bin/python -m unittest tests.test_gemini_frontend_analysis_normalizer
```

Expected: PASS, including existing coverage/gap failures and new overlap/quality tests.

- [ ] **Step 5: Write failing one-repair engine tests**

Add these tests using the existing `_FakeClient`, `_scene`, `_sample_payload`, and `BenchmarkAnalysisEngineContext` helpers:

```python
def test_quality_issue_requests_one_repair_then_accepts_valid_timeline_even_if_still_long():
    payload = _sample_payload()
    payload['normalized_analysis_tabs']['source']['metadata']['duration_sec'] = 15.0
    payload['normalized_analysis_tabs']['structure']['scenes'] = [
        _scene(scene_number=1, start_time_sec=0.0, end_time_sec=15.0),
    ]
    client = _FakeClient(payload)
    context = BenchmarkAnalysisEngineContext(
        project_id='project-1', benchmark_submission_id='submission-1',
        source_url='https://www.tiktok.com/@demo/video/1', platform_type='TIKTOK',
    )
    result = GeminiDirectBenchmarkAnalysisEngine()._repair_analysis_payload_if_needed(
        client=client, model_name='gemini-test', video_part=types.Part(text='video'), config=None,
        parsed_payload=payload, context=context, source_duration_sec=15.0, stage_timings=[],
    )
    self.assertEqual(result, payload)
    self.assertEqual(client.models.call_count, 1)

def test_fatal_timeline_issue_still_fails_after_one_invalid_repair():
    payload = _sample_payload()
    payload['normalized_analysis_tabs']['source']['metadata']['duration_sec'] = 20.0
    payload['normalized_analysis_tabs']['structure']['scenes'] = [
        _scene(scene_number=1, start_time_sec=0.0, end_time_sec=7.0),
        _scene(scene_number=2, start_time_sec=10.0, end_time_sec=20.0),
    ]
    client = _FakeClient(payload)
    context = BenchmarkAnalysisEngineContext(
        project_id='project-1', benchmark_submission_id='submission-1',
        source_url='https://www.tiktok.com/@demo/video/1', platform_type='TIKTOK',
    )
    with self.assertRaises(GeminiFrontendAnalysisNormalizationError):
        GeminiDirectBenchmarkAnalysisEngine()._repair_analysis_payload_if_needed(
            client=client, model_name='gemini-test', video_part=types.Part(text='video'), config=None,
            parsed_payload=payload, context=context, source_duration_sec=20.0, stage_timings=[],
        )
    self.assertEqual(client.models.call_count, 1)
```

- [ ] **Step 6: Implement one-repair behavior**

Set the repair limit to one. Enter repair when fatal issues or quality issues exist. After the one repair:

```python
if validation.passed:
    return candidate_payload
raise GeminiFrontendAnalysisNormalizationError(
    'Gemini benchmark analysis repair failed validation: '
    f'{_validation_issue_summary(validation)}'
)
```

Include both `issues` and `quality_issues` in repair prompt diagnostics. Ask for scenes near 10 seconds and preferably 7–13 seconds, while explicitly prioritizing full coverage, semantic boundaries, and no gaps/overlaps. Never raise only because `quality_issues` remain after repair.

- [ ] **Step 7: Run engine and prompt tests**

```bash
./venv/bin/python -m unittest \
  tests.test_gemini_direct_engine_repair_loop \
  tests.test_gemini_frontend_analysis_normalizer
```

Expected: PASS; fake client records exactly one repair call for quality-only input.

- [ ] **Step 8: Update runtime documentation and commit**

Document 10-second target, 7–13-second advisory range, one repair, and fatal timeline rules in `docs/architecture/benchmark-analysis-runtime.md`.

```bash
./venv/bin/python scripts/check_agent_docs.py
git diff --check
git add src/platform/benchmark/normalizers/gemini_frontend_analysis.py \
  src/platform/benchmark/engines/gemini_direct_engine.py \
  src/platform/benchmark/prompts/gemini_direct_analysis_prompt.py \
  docs/architecture/benchmark-analysis-runtime.md \
  tests/test_gemini_frontend_analysis_normalizer.py \
  tests/test_gemini_direct_engine_repair_loop.py
git commit -m 'fix: 씬 길이를 비치명 품질 기준으로 전환한다'
```

Expected: checks PASS and one focused AI commit created after the revert commit.

---

### Task 3: Remove Only the Backend Script-Track Contract

**Repository:** `/Users/phw/bukae-backend`

**Files:**
- Delete: `api-server/src/main/java/com/java/bukae/project/dto/response/BenchmarkFixedOverlayResponse.java`
- Delete: `api-server/src/main/java/com/java/bukae/project/dto/response/BenchmarkScriptTrackSegmentResponse.java`
- Modify: `api-server/src/main/java/com/java/bukae/project/dto/response/BenchmarkSceneTranscriptsResponse.java`
- Modify: `api-server/src/main/java/com/java/bukae/project/service/ProjectBenchmarkService.java`
- Modify: `api-server/src/test/java/com/java/bukae/project/controller/ProjectWorkflowControllerTest.java`
- Modify: `api-server/src/test/java/com/java/bukae/project/service/ProjectBenchmarkServiceTest.java`
- Modify: `docs/architecture/ai-backend-contracts.md`
- Preserve exactly: `ProjectRuntimeInternalService.java`, `ProjectTemporalActivitiesImpl.java`, their tests, `workflow-lifecycle.md`, and `workflow-signals.md`.

**Interfaces:**
- Consumes: restored AI `benchmark_scene_transcripts.v1` payload with `scenes[]`.
- Produces: previous scene-transcripts response containing `transcriptMode` and `scenes`, without `scriptTracksVersion`, `fixedOverlays`, `narrationSegments`, or `screenTextEvents`.

- [ ] **Step 1: Confirm clean status and preserve paths**

```bash
git status --short --branch
git show --format= --name-status 2bd08f4
```

Expected: clean `main`; 13 changed paths shown.

- [ ] **Step 2: Apply the inverse commit, then restore unrelated runtime changes**

```bash
git revert --no-commit 2bd08f4
git restore --source=HEAD --staged --worktree \
  api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java \
  api-server/src/main/java/com/java/bukae/project/workflow/ProjectTemporalActivitiesImpl.java \
  api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java \
  api-server/src/test/java/com/java/bukae/project/workflow/ProjectTemporalActivitiesImplTest.java \
  docs/architecture/workflow-lifecycle.md \
  docs/generated/workflow-signals.md
```

Expected: staged changes contain only script-track DTO/service/controller-test/service-test and AI contract documentation removal. Later safe failure-summary and refund changes remain present.

- [ ] **Step 3: Inspect the selective inverse before committing**

```bash
git diff --cached --name-status
git diff --cached --check
rg -n 'scriptTracksVersion|fixedOverlays|narrationSegments|screenTextEvents' api-server/src/main docs/architecture/ai-backend-contracts.md
```

Expected: no production response or service references to removed script-track fields; preserved runtime files absent from staged diff.

- [ ] **Step 4: Run focused Backend tests**

```bash
python3 scripts/check_agent_docs.py
cd api-server
./gradlew --no-daemon test \
  --tests com.java.bukae.project.service.ProjectBenchmarkServiceTest \
  --tests com.java.bukae.project.controller.ProjectWorkflowControllerTest \
  --tests com.java.bukae.project.runtime.ProjectRuntimeInternalServiceTest
```

Expected: PASS.

- [ ] **Step 5: Commit the selective rollback**

```bash
git commit -m 'revert: 독립 스크립트 트랙 API 계약을 제거한다'
```

Expected: one Backend commit; `git status --short` empty.

---

### Task 4: Revert the Frontend Script-Track Flow

**Repository:** `/Users/phw/bukae_client`

**Files:**
- Revert commits: `e78551a2`, `75195283`, `da4df5ce`, `21b3e391`, `0beedc84`
- Preserve: `c53125ee` modal portal fix and `e349ada0` approved design spec.

**Interfaces:**
- Consumes: restored Backend scene-transcripts response.
- Produces: previous scene-based analysis tab, script-source selection, planning preview, and story layout.

- [ ] **Step 1: Confirm clean status and commit ancestry**

```bash
git status --short --branch
git log --oneline --ancestry-path c53125ee..e78551a2
```

Expected: clean `develop`; exactly five feature commits listed.

- [ ] **Step 2: Revert the five commits newest-first into one commit**

```bash
git revert --no-commit e78551a2
git revert --no-commit 75195283
git revert --no-commit da4df5ce
git revert --no-commit 21b3e391
git revert --no-commit 0beedc84
git diff --cached --check
git commit -m '[analyze] revert: 독립 스크립트 트랙 흐름을 제거한다'
```

Expected: one rollback commit; modal portal and approved spec remain.

- [ ] **Step 3: Run focused Frontend tests without port 3002**

```bash
pnpm --filter bukae_analyze test -- \
  features/analysisPage \
  features/planningSetup \
  lib/services/mappers
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze lint
```

Expected: PASS. No local dev or E2E server started.

- [ ] **Step 4: Run the required Webpack production build**

```bash
pnpm --filter bukae_analyze exec next build --webpack
```

Expected: PASS. Do not use Turbopack and do not deploy.

---

### Task 5: Cross-Repository Contract Gate

**Files:**
- Verify only; no new feature files.

**Interfaces:**
- Consumes: AI scene payload, Backend scene response, Frontend scene consumer from Tasks 1–4.
- Produces: evidence that independent script-track and split/merge contracts are gone while timeline quality policy remains.

- [ ] **Step 1: Verify repository cleanliness and commit intent**

```bash
git -C /Users/phw/bukae-ai status --short
git -C /Users/phw/bukae-backend status --short
git -C /Users/phw/bukae_client status --short
git -C /Users/phw/bukae-ai log -3 --oneline
git -C /Users/phw/bukae-backend log -2 --oneline
git -C /Users/phw/bukae_client log -3 --oneline
```

Expected: all worktrees clean; only planned revert/policy/spec commits added.

- [ ] **Step 2: Run complete AI and Backend gates once**

```bash
cd /Users/phw/bukae-ai
./venv/bin/python scripts/check_agent_docs.py
./venv/bin/python -m unittest \
  tests.test_llm_client \
  tests.test_prompt_budgeting \
  tests.test_benchmark_runtime \
  tests.test_benchmark_engine_resolver \
  tests.test_gemini_frontend_analysis_normalizer \
  tests.test_planning_llm_engine \
  tests.test_reference_template

cd /Users/phw/bukae-backend/api-server
./gradlew --no-daemon test
```

Expected: PASS.

- [ ] **Step 3: Verify removed and preserved contracts**

```bash
rg -n 'benchmark_script_tracks.v1|sourceSceneIds|scriptTracksVersion' \
  /Users/phw/bukae-ai/src \
  /Users/phw/bukae-backend/api-server/src/main \
  /Users/phw/bukae_client/apps/bukae_analyze

rg -n 'Payment Required|safe.*summary|failure.*summary' \
  /Users/phw/bukae-backend/api-server/src/main \
  /Users/phw/bukae_client/apps/bukae_analyze
```

Expected: removed feature symbols absent from active production paths; safe user-facing failure handling remains.

- [ ] **Step 4: Stop without push or deployment**

Report changed files, commit SHAs, passed checks, attempted-but-blocked checks, remaining risks, and manual smoke steps. Do not push, pull GPU, restart services, or deploy until separately requested.
