# Step4 Reference Captures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Step4 촬영가이드 씬카드에 원본 영상 기준 레퍼런스 캡쳐 3~5장을 표시하고, PDF에는 씬별 가로 이미지 스트립으로 포함한다.

**Architecture:** 이 기능은 정식 고정 기능이 아니라 MVP 배포 전 빠르게 켜보고 별로면 즉시 끌 수 있는 실험 기능이다. AI worker는 feature flag가 켜진 경우에만 generation 완료 직전에 씬별 time range에서 deterministic timestamp 3~5개를 뽑아 ffmpeg로 WebP/JPEG 캡쳐를 만들고 Supabase Storage에 업로드한다. Backend는 `guidePreview.scenes[].reference_captures`를 별도 DB join 없이 기존 JSON guide preview/artifact 흐름으로 저장·반환한다. Frontend는 optional `referenceCaptures` 계약을 사용해 캡쳐가 있을 때만 Step4 웹 캐러셀/PDF strip을 렌더하고, 없으면 기존 화면과 동일하게 유지한다.

**Tech Stack:** Python AI worker, ffmpeg, Supabase Storage, Spring Boot backend, Next.js/React frontend, Playwright mock API.

## Global Constraints

- Step3에는 캡쳐를 표시하지 않는다. Step4 촬영가이드에만 표시한다.
- MVP에서는 Vision 모델로 “대표 1장”을 고르지 않는다. 씬별 3~5장 chronological captures를 그대로 보여준다.
- 이미지가 없는 scene은 기존 Step4 UI/PDF와 동일하게 동작해야 한다.
- Backend와 frontend DB는 다르므로 운영 이벤트/ops DB join 전제는 사용하지 않는다.
- Backend는 schema migration 없이 기존 generation JSON preview/artifact 저장 흐름만 사용한다.
- Frontend app boundary는 `/Users/phw/bukae_client/apps/bukae_analyze`다.
- Backend/AI는 작업 브랜치를 따로 만들고, frontend는 `develop` 위에서 작업한다.
- Verification must distinguish passed checks from blocked checks.
- AI feature flag default is OFF in code: `GENERATION_REFERENCE_CAPTURES_ENABLED=false`.
- 실험을 켤 때만 server env에서 `GENERATION_REFERENCE_CAPTURES_ENABLED=true`로 바꾼다.
- 실험이 별로면 AI env만 false로 돌리면 신규 생성 결과에는 캡쳐가 붙지 않아야 한다.
- 이미 생성된 guide에 `reference_captures`가 있더라도 frontend는 optional 렌더만 하므로 제거 작업 없이 운영 가능해야 한다.

---

## File Structure

### AI worker `/Users/phw/bukae-ai`

- Create: `src/platform/generation/reference_captures.py`
  - feature flag가 꺼져 있으면 전체 캡쳐 파이프라인 skip
  - scene time range에서 capture timestamp 목록 생성
  - source video path와 timestamp로 ffmpeg still 추출
  - storage key 생성 및 Supabase upload
  - `reference_captures` API shape 생성
- Modify: `src/platform/activities/generation_activities.py`
  - guide generation 결과가 나온 뒤, backend completion callback 전에 reference captures를 guide preview scenes에 merge
  - 실패 시 generation 전체 실패가 아니라 warning log 후 캡쳐 없이 진행
- Modify if needed: `src/utils/storage_paths.py`
  - generation reference capture storage key helper 추가
- Modify if needed: `src/utils/supabase_storage.py`
  - 기존 upload helper가 binary/image upload를 지원하지 않으면 최소 확장
- Tests:
  - Create: `tests/test_generation_reference_captures.py`
  - Modify: `tests/test_runtime_entrypoints.py` or generation activity tests if existing flow has fixture coverage

### Backend `/Users/phw/bukae-backend`

- Modify: `api-server/src/main/java/com/java/bukae/project/dto/internal/request/GenerationCompleteRequest.java`
  - 기존 `guideContent` / `guidePreview` Map 구조가 arbitrary nested JSON을 받는지 확인
  - typed DTO 추가는 피하고, 필요 시 OpenAPI/docs description만 보강
- Modify: `api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java`
  - `completeGeneration`이 `reference_captures`를 제거하지 않고 `GenerationView`와 GUIDE_JSON artifact에 그대로 저장하는지 테스트로 고정
  - operational log에 `reference_capture_count` 정도만 추가 가능
- Modify: `api-server/src/main/java/com/java/bukae/project/dto/response/GenerationResponse.java`
  - `guidePreview` schema 설명에 `scenes[].reference_captures[]` optional shape 문서화
- Tests:
  - Add/modify `ProjectRuntimeInternalService` generation completion test
  - Verify response serialization includes nested `reference_captures`

### Frontend `/Users/phw/bukae_client/apps/bukae_analyze`

- Already committed mock-first UI:
  - `features/shootingGuide/ui/SceneCard/index.tsx`
  - `features/shootingGuide/lib/shootingGuidePrintDocument.ts`
  - `features/shootingGuide/types/viewModel.ts`
  - `lib/services/mappers/generationMapper.ts`
  - `lib/types/domain/shootingGuide.ts`
  - `e2e/mock-api/src/main.ts`
- Next frontend task:
  - Add mapper/unit tests for `reference_captures`
  - Add print document test asserting reference capture strip appears only when captures exist
  - Optionally tune carousel ratio after real captures replace SVG mock

---

## Contract

## Experiment Control

This feature must be removable by configuration, not by emergency code deletion.

AI env flags:

```env
GENERATION_REFERENCE_CAPTURES_ENABLED=false
GENERATION_REFERENCE_CAPTURE_MAX_PER_SCENE=4
```

Rules:

- Code default for `GENERATION_REFERENCE_CAPTURES_ENABLED` must be `false`.
- If disabled, AI must not run ffmpeg and must not upload images.
- If disabled, AI must omit `reference_captures` from new guide preview scenes.
- Backend must not require, validate, or transform this field beyond normal JSON preservation.
- Frontend must render the old layout when captures are absent.
- No database migration, no new table, no mandatory field.

---

AI/backend/frontend shared optional scene field:

```json
{
  "scene_no": 1,
  "title": "첫 장면 - 결과 선공개",
  "start_time_sec": 0,
  "end_time_sec": 3,
  "visual": "완성된 결과물을 화면 중앙에 크게 보여줍니다.",
  "narration": "이 방식이면 초보자도 바로 따라할 수 있어요.",
  "planning_basis": "레퍼런스의 결과 선공개 훅을 적용했습니다.",
  "reference_captures": [
    {
      "image_url": "https://storage.../scene-001-01.webp",
      "timestamp_sec": 1.2,
      "label": "00:01"
    }
  ]
}
```

Rules:

- `reference_captures` is optional.
- `image_url` is required for each item.
- `timestamp_sec` can be `null` only if upload succeeded but source timestamp is unavailable; normal path should provide it.
- `label` should be `mm:ss`.
- Max 5 captures per scene.
- Recommended image: WebP, width 720px, portrait source preserved via `scale=720:-2`, quality around 80.

---

## Task 1: AI timestamp selection and ffmpeg extraction unit

**Files:**
- Create: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Create: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`
- Modify: `/Users/phw/bukae-ai/src/utils/settings.py`

**Interfaces:**
- Produces:
  - `select_capture_timestamps(start_sec: float, end_sec: float) -> list[float]`
  - `is_reference_captures_enabled(settings) -> bool`
  - `format_capture_label(timestamp_sec: float) -> str`
  - `extract_reference_capture(source_path: str, timestamp_sec: float, output_path: str) -> None`

- [ ] Write tests for timestamp selection:
- [ ] Write settings/flag tests:
  - Default `GENERATION_REFERENCE_CAPTURES_ENABLED` is false.
  - Env `GENERATION_REFERENCE_CAPTURES_ENABLED=true` enables capture generation.
  - Env `GENERATION_REFERENCE_CAPTURE_MAX_PER_SCENE=3` caps timestamp count at 3.
  - Scene `12.0 -> 22.0` returns 5 timestamps near 10/30/50/70/90%: `[13.0, 15.0, 17.0, 19.0, 21.0]`.
  - Scene `0.0 -> 3.0` returns 3 timestamps, avoiding exact 0 and exact end.
  - Invalid or zero duration returns empty list.
- [ ] Implement `select_capture_timestamps`.
- [ ] Implement settings fields without adding them to `.env.example` unless explicitly requested:
  - `generation_reference_captures_enabled: bool = False`
  - `generation_reference_capture_max_per_scene: int = 4`
- [ ] Implement `format_capture_label` as `mm:ss`.
- [ ] Implement `extract_reference_capture` using subprocess ffmpeg:
  - command shape:
    - `ffmpeg -y -ss {timestamp} -i {source_path} -frames:v 1 -vf scale=720:-2 -q:v 3 {output_path}`
  - raise a typed/local exception on non-zero exit.
- [ ] Run:
  - `cd /Users/phw/bukae-ai && venv/bin/python -m pytest tests/test_generation_reference_captures.py -q`
- [ ] Commit:
  - `[bukae-ai] feat: 씬 레퍼런스 캡쳐 추출 유틸 추가`

## Task 2: AI source video + storage integration

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Modify if needed: `/Users/phw/bukae-ai/src/utils/storage_paths.py`
- Modify if needed: `/Users/phw/bukae-ai/src/utils/supabase_storage.py`
- Test: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`

**Interfaces:**
- Consumes:
  - `select_capture_timestamps`
  - `extract_reference_capture`
- Produces:
  - `build_reference_capture_key(project_id: str, generation_request_id: str, scene_number: int, index: int) -> str`
  - `materialize_scene_reference_captures(...)-> list[dict[str, object]]`

- [ ] Inspect existing source video materialization surfaces:
  - `/Users/phw/bukae-ai/src/platform/benchmark/source_video_assets.py`
  - `/Users/phw/bukae-ai/src/platform/benchmark/source_materializer.py`
  - `/Users/phw/bukae-ai/src/utils/supabase_storage.py`
- [ ] Add tests with fake extractor/uploader:
  - Given two scene timestamps, returns two dicts with `image_url`, `timestamp_sec`, `label`.
  - Given feature flag disabled, returns empty list and does not call extractor/uploader.
  - If one extraction fails, logs/skips that frame and keeps remaining captures.
  - If source video path is unavailable, returns empty list without failing generation.
- [ ] Implement storage key:
  - `projects/{project_id}/generations/{generation_request_id}/reference-captures/scene-{scene_number:03d}-{index:02d}.webp`
- [ ] Use existing Supabase upload helper where possible.
- [ ] Keep upload public URL compatible with frontend `image_url`.
- [ ] Run:
  - `cd /Users/phw/bukae-ai && venv/bin/python -m pytest tests/test_generation_reference_captures.py -q`
- [ ] Commit:
  - `[bukae-ai] feat: 레퍼런스 캡쳐 업로드 계약 추가`

## Task 3: AI generation activity merge

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/activities/generation_activities.py`
- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Tests:
  - Existing generation activity test or new `tests/test_generation_reference_captures.py`

**Interfaces:**
- Consumes:
  - `materialize_scene_reference_captures`
- Produces:
  - Guide preview scenes enriched with `reference_captures`

- [ ] Locate the exact point where guide preview JSON is assembled before backend completion callback.
- [ ] Add a pure helper:
  - `attach_reference_captures_to_guide_preview(guide_preview: dict, captures_by_scene_no: dict[int, list[dict]]) -> dict`
- [ ] Test helper:
  - Existing scene fields remain unchanged.
  - When feature flag is disabled, helper/activity leaves guide preview unchanged.
  - Scenes with no captures do not get empty noisy data unless existing convention prefers empty arrays.
  - Unknown scene number is ignored.
- [ ] In activity:
  - Resolve source video local path from existing benchmark/source materialization output.
  - Check `generation_reference_captures_enabled` before resolving source video or running ffmpeg.
  - For each generated scene with valid `start_time_sec`/`end_time_sec`, generate captures.
  - Merge into `guidePreview.scenes`.
  - On capture pipeline exception, log `reference_capture.failed` and continue with guide completion.
- [ ] Run:
  - `cd /Users/phw/bukae-ai && venv/bin/python -m pytest tests/test_generation_reference_captures.py tests/test_runtime_entrypoints.py -q`
- [ ] Commit:
  - `[bukae-ai] feat: 촬영가이드 완료에 레퍼런스 캡쳐 포함`

## Task 4: Backend pass-through regression

**Files:**
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/dto/response/GenerationResponse.java`
- Test: existing `ProjectRuntimeInternalService` test file

**Interfaces:**
- Consumes:
  - AI callback `guideContent` / `guidePreview` with `scenes[].reference_captures`
- Produces:
  - `GET /api/v1/projects/{projectId}/generations/{generationRequestId}` includes same nested field under `guidePreview`

- [ ] Write/extend backend test:
  - Build a generation completion request with guide content containing `reference_captures`.
  - Complete generation.
  - Fetch or inspect persisted `GenerationView`.
  - Assert nested `reference_captures[0].image_url`, `timestamp_sec`, `label` are preserved.
- [ ] If test already passes without code change, only update docs/schema annotations and operational log count.
- [ ] Do not introduce a backend feature flag unless tests show backend cannot safely pass through optional JSON. The off switch lives in AI env.
- [ ] If code drops unknown fields, fix only the mapper/persistence normalization that drops it.
- [ ] Add log field if straightforward:
  - `reference_capture_count`
- [ ] Run with Java 21:
  - `cd /Users/phw/bukae-backend/api-server && ./gradlew test --tests '*ProjectRuntimeInternalService*'`
- [ ] Commit:
  - `[bukae-backend] feat: 생성 결과 레퍼런스 캡쳐 전달 보존`

## Task 5: Frontend production contract tests and polish

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/shootingGuide/lib/shootingGuidePrintDocument.test.ts`
- Modify if needed: `/Users/phw/bukae_client/apps/bukae_analyze/features/shootingGuide/ui/SceneCard/index.tsx`

**Interfaces:**
- Consumes:
  - `guidePreview.scenes[].reference_captures`
- Produces:
  - `ShootingSceneViewModel.referenceCaptures`
  - Web carousel and PDF strip

- [ ] Add mapper test:
  - raw `reference_captures` snake_case becomes domain `referenceCaptures`.
  - Missing `reference_captures` keeps old view model behavior and renders no carousel.
  - `image_url`, `timestamp_sec`, `label` are preserved.
- [ ] Add view-model test:
  - domain scene captures become `ShootingSceneViewModel.referenceCaptures`.
- [ ] Add print document test:
  - When captures exist, HTML contains `reference-capture-strip` and image URL.
  - When captures are absent, no reference capture section is emitted.
- [ ] If real capture aspect ratio differs from mock, tune SceneCard grid:
  - Keep director column as-is.
  - Left pane inner grid remains text column + capture carousel.
- [ ] Run:
  - `cd /Users/phw/bukae_client/apps/bukae_analyze && pnpm typecheck`
  - `cd /Users/phw/bukae_client/apps/bukae_analyze && pnpm test -- generationMapper mapShootingGuideToViewModel shootingGuidePrintDocument`
  - `cd /Users/phw/bukae_client/apps/bukae_analyze && pnpm e2e:shooting-guide`
- [ ] Commit:
  - `[bukae_analyze] feat: 레퍼런스 캡쳐 계약 테스트 보강`

## Task 6: Cross-repo integration smoke

**Files:**
- No required source edits unless smoke reveals a contract mismatch.

**Interfaces:**
- Verifies:
  - AI output shape
  - Backend persistence/response
  - Frontend Step4 rendering

- [ ] Start backend and AI in a dev environment with ffmpeg installed.
- [ ] Run first with `GENERATION_REFERENCE_CAPTURES_ENABLED=false`:
  - Confirm no ffmpeg/upload logs.
  - Confirm backend response has no `reference_captures`.
  - Confirm frontend old Step4 layout remains.
- [ ] Then run with `GENERATION_REFERENCE_CAPTURES_ENABLED=true`:
- [ ] Run one generation from a known short source video.
- [ ] Inspect AI callback payload or backend stored GUIDE_JSON:
  - `guidePreview.scenes[0].reference_captures.length` is between 3 and 5.
  - URLs are reachable in the browser.
- [ ] Open frontend Step4:
  - Image carousel appears.
  - Left/right buttons work.
  - Dot indicator active state changes.
  - No captures case still looks like the old card.
- [ ] Export PDF:
  - Capture strip appears horizontally.
  - It does not create excessive vertical pages for 3~5 images.
- [ ] Final verification commands:
  - AI targeted pytest
  - Backend targeted Gradle test
  - Frontend typecheck + focused tests + e2e shooting-guide
- [ ] Create/push branches and PRs per Bukae workflow.

---

## Rollout Notes

- Default rollout state is OFF. Merge/deploy code safely, then enable only on AI server env for experiment.
- Fast rollback is AI env only: set `GENERATION_REFERENCE_CAPTURES_ENABLED=false` and restart/redeploy the AI worker.
- If ffmpeg is unavailable on the AI server, keep the flag OFF until the package/install step is complete.
- If storage upload fails, generation should still complete and logs should show `reference_capture.failed`.
- If source materialization is unavailable for a provider, omit captures for that generation rather than failing Step4.
- Add metrics/logs later only if MVP confirms the feature is useful:
  - `reference_capture.started`
  - `reference_capture.completed`
  - `reference_capture.failed`
  - `reference_capture_count`

## Self-Review

- Spec coverage: Step4-only UI, 3~5 captures, PDF horizontal strip, AI/backend/frontend flow, and quick experiment off-switch are covered by Tasks 1–6.
- Placeholder scan: no TBD/TODO placeholders remain.
- Type consistency: shared contract uses `reference_captures` externally and `referenceCaptures` in frontend/domain view models.
