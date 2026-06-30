# Step4 Reference Captures Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** AB-test Step4 reference captures into a production feature where AI selects representative scene timestamps, ffmpeg captures them, Supabase stores object paths, backend re-signs URLs on read, and frontend keeps using `imageUrl`.

**Architecture:** AI worker owns timestamp selection, capture extraction, upload, and persisted `image_path` attachment during generation. Backend owns read-time `image_path -> image_url` hydration using Supabase signed URLs so future history APIs can reuse the same contract. Frontend remains mostly unchanged and consumes `reference_captures[].image_url`.

**Tech Stack:** Python AI worker, ffmpeg, Supabase Storage REST/client helper already used in `bukae-ai`, Spring Boot backend, Supabase Storage signed URL REST calls, Vitest/TypeScript frontend mapper tests.

## Global Constraints

- Frontend repo: `/Users/phw/bukae_client`; app boundary: `/Users/phw/bukae_client/apps/bukae_analyze`.
- Backend repo: `/Users/phw/bukae-backend`; feature work should branch from latest available development base and PR target is `main`.
- AI worker repo: `/Users/phw/bukae-ai`; feature work should branch from latest available development base and PR target is `main`.
- Commit message format: `[repo] feat: Korean commit message`.
- Do not break current frontend contract: UI/PDF should keep reading `referenceCaptures[].imageUrl`.
- Persisted storage contract must prefer `image_path`; signed `image_url` is response/runtime convenience only.
- Capture count policy: `max_reference_captures = clamp(ceil(scene_duration_sec / 2.5), 1, 4)`.
- AI timestamp selection is primary; equal-distribution timestamps are fallback only when AI returns no valid timestamp for a scene.
- Capture failures must not fail Step4 generation.
- Use existing local style and tests before adding new abstractions.

---

## File Structure

### AI Worker

- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
  - Owns capture count policy, AI timestamp hint validation, fallback timestamps, ffmpeg extraction, upload, and `reference_captures` attachment.
- Modify: `/Users/phw/bukae-ai/src/platform/activities/generation_activities.py`
  - Ensures capture attachment runs inside generation completion flow, not after Step4 render.
- Modify: `/Users/phw/bukae-ai/src/utils/settings.py`
  - Keeps production defaults: enabled, max 4, timeout/concurrency values.
- Modify or create: `/Users/phw/bukae-ai/src/agent/prompts/generation/shared/generation_filming_guide_prompt.yaml`
  - Adds AI instruction/schema for `reference_capture_hints` if generation prompt owns scene JSON.
- Modify: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`
  - Regression tests for max count, AI hint validation, fallback, `image_path` persistence, and generation-success-on-capture-failure.

### Backend

- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectStorageAssetService.java`
  - Reuse current Supabase config and add batch/single signed URL helper usable by generation response hydration.
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlHydrator.java`
  - Traverses generation payload maps and injects fresh `image_url` from `image_path`.
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/dto/response/GenerationResponse.java`
  - Hydrates generation guide preview/result response before sending to frontend, following existing DTO mapping style.
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java`
  - Keep persisted AI result payload as-is; do not require DB schema changes.
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java`
  - Existing pass-through test should assert `image_path` persists.
- Create or modify backend service test near existing project service tests:
  - `ReferenceCaptureUrlHydratorTest` verifies signed URL injection and fallback behavior.

### Frontend

- Modify only if needed: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
  - Ensure existing mapper keeps `image_url -> imageUrl`.
- Modify only if needed: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts`
  - Add compatibility test for `image_path` present with `image_url`.

---

### Task 1: AI Capture Count Policy and Timestamp Validation

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Test: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`

**Interfaces:**
- Produces: `calculate_reference_capture_limit(duration_sec: float | int | None) -> int`
- Produces: `select_valid_reference_timestamps(scene: Mapping[str, Any], hints: Sequence[Mapping[str, Any]]) -> list[ReferenceCaptureTimestamp]`
- Produces: fallback only if zero valid AI timestamps remain.

- [ ] **Step 1: Write failing tests for duration-based max count**

Add tests covering:

```python
def test_reference_capture_limit_scales_by_scene_duration():
    assert calculate_reference_capture_limit(0.1) == 1
    assert calculate_reference_capture_limit(2.5) == 1
    assert calculate_reference_capture_limit(2.6) == 2
    assert calculate_reference_capture_limit(5.0) == 2
    assert calculate_reference_capture_limit(5.1) == 3
    assert calculate_reference_capture_limit(7.6) == 4
    assert calculate_reference_capture_limit(10.0) == 4
    assert calculate_reference_capture_limit(20.0) == 4
```

- [ ] **Step 2: Write failing tests for AI hints first and fallback only when empty**

Use scene range `10.0s - 20.0s`.

```python
def test_ai_reference_capture_hints_are_primary_and_limited():
    scene = {"scene_id": "scene-1", "time_range": {"start_sec": 10.0, "end_sec": 20.0, "duration_sec": 10.0}}
    hints = [
        {"timestamp_sec": 11.0, "reason": "first valid"},
        {"timestamp_sec": 12.0, "reason": "second valid"},
        {"timestamp_sec": 21.0, "reason": "outside"},
    ]

    timestamps = select_valid_reference_timestamps(scene, hints)

    assert [item.timestamp_sec for item in timestamps] == [11.0, 12.0]
    assert [item.reason for item in timestamps] == ["first valid", "second valid"]
```

```python
def test_reference_capture_fallback_only_when_ai_hints_are_empty_or_invalid():
    scene = {"scene_id": "scene-1", "time_range": {"start_sec": 10.0, "end_sec": 20.0, "duration_sec": 10.0}}

    timestamps = select_valid_reference_timestamps(scene, [{"timestamp_sec": 99.0, "reason": "outside"}])

    assert [item.timestamp_sec for item in timestamps] == [12.0, 14.0, 16.0, 18.0]
    assert all(item.source == "fallback" for item in timestamps)
```

- [ ] **Step 3: Run tests and verify they fail**

Run:

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_generation_reference_captures.py -q
```

Expected: FAIL due to missing or old selection helpers.

- [ ] **Step 4: Implement minimal policy helpers**

Implementation requirements:

```python
@dataclass(frozen=True)
class ReferenceCaptureTimestamp:
    timestamp_sec: float
    reason: str | None = None
    source: str = "ai"
```

```python
def calculate_reference_capture_limit(duration_sec: float | int | None) -> int:
    try:
        duration = float(duration_sec or 0)
    except (TypeError, ValueError):
        return 0
    if duration <= 0:
        return 0
    return max(1, min(4, math.ceil(duration / 2.5)))
```

Fallback positions:

```python
FALLBACK_CAPTURE_POSITIONS_BY_COUNT = {
    1: [0.5],
    2: [1 / 3, 2 / 3],
    3: [0.25, 0.5, 0.75],
    4: [0.2, 0.4, 0.6, 0.8],
}
```

Validation:
- Parse scene start/end/duration from existing `time_range`, `timeRange`, `start_time_sec`, `end_time_sec`, `duration_sec` support.
- Drop non-numeric timestamps.
- Drop timestamps outside `[start_sec, end_sec]`.
- Dedupe near-duplicates with a small threshold such as `0.25s`.
- Keep original AI order up to `max_reference_captures`.
- If no valid AI timestamp remains, generate fallback timestamps for the calculated max count.

- [ ] **Step 5: Re-run tests**

Run:

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_generation_reference_captures.py -q
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
cd /Users/phw/bukae-ai
git add src/platform/generation/reference_captures.py tests/test_generation_reference_captures.py
git commit -m "[bukae-ai] feat: 씬 길이 기반 캡쳐 시점 선택 정책 추가"
```

---

### Task 2: AI Prompt/Schema for Reference Capture Hints

**Files:**
- Modify: `/Users/phw/bukae-ai/src/agent/prompts/generation/shared/generation_filming_guide_prompt.yaml`
- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Test: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`

**Interfaces:**
- Consumes: `calculate_reference_capture_limit(...)`
- Produces: generation output may include scene-level `reference_capture_hints` or equivalent timestamp hints.

- [ ] **Step 1: Write failing test that extracts AI hints from scene payload**

Expected input:

```python
scene = {
    "scene_id": "scene-1",
    "time_range": {"start_sec": 0.0, "end_sec": 10.0, "duration_sec": 10.0},
    "reference_capture_hints": [
        {"timestamp_sec": 2.3, "reason": "subject visible"},
        {"timestamp_sec": 6.8, "reason": "overlay visible"},
    ],
}
```

Expected output: two AI timestamps, not fallback.

- [ ] **Step 2: Add prompt instructions**

Add a compact prompt block:

```yaml
reference_capture_hints:
  instruction: |
    For each scene, choose up to max_reference_captures representative timestamps.
    Choose moments that best represent visual guide, subject, camera, required exposure, script/fixed overlay, and director intent.
    Do not exceed max_reference_captures.
    Prefer fewer timestamps when the scene has little visual variation.
    Avoid the first/last transition moments when possible.
    Return only timestamps inside the scene time_range.
  schema:
    - scene_id: string
      max_reference_captures: number
      timestamps:
        - timestamp_sec: number
          reason: string
```

If the existing prompt is not schema-driven, insert the same instructions in the existing generation guide output section using its local format.

- [ ] **Step 3: Ensure max count is passed into generation context or scene preparation**

Where scenes are assembled for prompt context, include:

```json
"max_reference_captures": 1..4
```

If the generation output already has final scenes only after LLM, prefer adding an internal post-generation hint extraction path that reads any `reference_capture_hints` returned by the model. Do not add raw benchmark payload to prompt context.

- [ ] **Step 4: Run focused tests**

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_generation_reference_captures.py tests/test_generation_filming_guide.py -q
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/phw/bukae-ai
git add src/agent/prompts/generation/shared/generation_filming_guide_prompt.yaml src/platform/generation/reference_captures.py tests/test_generation_reference_captures.py
git commit -m "[bukae-ai] feat: 촬영가이드 캡쳐 후보 선택 지시 추가"
```

---

### Task 3: AI Supabase Upload Contract Uses `image_path`

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Modify: `/Users/phw/bukae-ai/src/utils/settings.py`
- Test: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`

**Interfaces:**
- Produces: each capture item includes `image_path`, `timestamp_sec`, `label`, and optional `reason`.
- May include `image_url` only as temporary runtime compatibility.

- [ ] **Step 1: Write failing test for persisted `image_path`**

Test should mock upload to return:

```python
"users/user-1/projects/project-1/reference-captures/generation-1/scene-001-001.webp"
```

Assert generated capture item:

```python
assert capture["image_path"] == "users/user-1/projects/project-1/reference-captures/generation-1/scene-001-001.webp"
assert capture["image_url"] == "https://signed.example/current"
assert capture["timestamp_sec"] == 2.0
assert capture["label"] == "00:02"
```

- [ ] **Step 2: Implement path-first upload result**

Storage path format:

```text
users/{user_id}/projects/{project_id}/reference-captures/{generation_request_id}/scene-{scene_index:03d}-{capture_index:03d}.webp
```

If `user_id` is unavailable in AI context, use the currently available project-scoped prefix and document it in the test name. Backend must be able to sign exactly the stored path.

- [ ] **Step 3: Keep `image_url` compatibility but treat it as optional**

Implementation rules:
- `image_path` is required for uploaded captures.
- `image_url` may be included if the current Supabase helper already returns a signed URL.
- If signing fails after upload, still attach `image_path`.

- [ ] **Step 4: Run tests**

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_generation_reference_captures.py -q
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/phw/bukae-ai
git add src/platform/generation/reference_captures.py src/utils/settings.py tests/test_generation_reference_captures.py
git commit -m "[bukae-ai] feat: 레퍼런스 캡쳐 저장 경로 계약 적용"
```

---

### Task 4: AI Generation Flow Runs Captures In-Band but Non-Fatal

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/activities/generation_activities.py`
- Modify: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Test: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`
- Optional Test: `/Users/phw/bukae-ai/tests/test_runtime_entrypoints.py`

**Interfaces:**
- Consumes: `attach_reference_captures_to_generation_result(result, context=...)`
- Produces: generation result that already includes reference captures before backend completion callback.

- [ ] **Step 1: Write test that capture failure does not fail generation**

Mock ffmpeg/upload failure and assert:

```python
result = attach_reference_captures_to_generation_result(result, context=context)
assert result["guideContent"]["filming_guide"]["scenes"][0].get("reference_captures", []) == []
```

Also assert the function returns the original generation structure.

- [ ] **Step 2: Add timeout/concurrency config defaults**

In `settings.py`, keep or add:

```python
generation_reference_captures_enabled: bool = True
generation_reference_capture_max_per_scene: int = 4
generation_reference_capture_seconds_per_image: float = 2.5
generation_reference_capture_timeout_seconds: int = 30
generation_reference_capture_ffmpeg_concurrency: int = 2
generation_reference_capture_upload_concurrency: int = 4
```

Do not require `.env.example` update unless user asks.

- [ ] **Step 3: Ensure activity invocation is inside generation completion flow**

In `generation_activities.py`, ensure capture attachment occurs before the final result is sent to backend completion callback.

Required behavior:
- Generation text success remains success even if all captures fail.
- Log partial failures with project id and generation request id.
- Do not perform a separate Step4 frontend-triggered loading path.

- [ ] **Step 4: Run tests**

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_generation_reference_captures.py tests/test_runtime_entrypoints.py -q
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/phw/bukae-ai
git add src/platform/activities/generation_activities.py src/platform/generation/reference_captures.py src/utils/settings.py tests/test_generation_reference_captures.py
git commit -m "[bukae-ai] feat: 생성 결과에 레퍼런스 캡쳐 포함"
```

---

### Task 5: Backend Storage Signed URL Helper for Reference Captures

**Files:**
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectStorageAssetService.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectStorageAssetServiceTest.java` or nearest existing service test.

**Interfaces:**
- Produces: `public String createSignedAssetUrl(String rawPath)` already exists; verify it supports reference capture paths.
- Optional Produces: `public Map<String, String> createSignedAssetUrls(Collection<String> rawPaths)` if batching is useful.

- [ ] **Step 1: Write test for signing arbitrary stored object path**

Mock `RestTemplate` Supabase signed URL response:

```json
{"signedURL": "/storage/v1/object/sign/bukae-project-artifacts/users/u/projects/p/reference-captures/g/scene-001-001.webp?token=abc"}
```

Assert output is absolute Supabase URL or current service’s established signed URL format.

- [ ] **Step 2: Reuse existing config**

Use:

```properties
app.supabase.url
app.supabase.service-key
app.supabase.storage-bucket
app.supabase.signed-url-ttl-seconds
```

Do not introduce a second Supabase storage client unless existing service cannot support this.

- [ ] **Step 3: Run focused backend test**

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ProjectStorageAssetService*'
```

Expected: PASS. If Java version blocks execution, report exact required JDK; current backend test environment expects Java 21.

- [ ] **Step 4: Commit**

```bash
cd /Users/phw/bukae-backend
git add api-server/src/main/java/com/java/bukae/project/service/ProjectStorageAssetService.java api-server/src/test/java/com/java/bukae/project/service/ProjectStorageAssetServiceTest.java
git commit -m "[bukae-backend] feat: 레퍼런스 캡쳐 서명 URL 생성 지원"
```

---

### Task 6: Backend Hydrates `reference_captures[].image_url` From `image_path`

**Files:**
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlHydrator.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ReferenceCaptureUrlHydratorTest.java`
- Modify response mapping site after inspecting actual flow:
  - likely `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/dto/response/GenerationResponse.java`
  - or `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectGenerationService.java`

**Interfaces:**
- Produces: `Map<String, Object> hydrateReferenceCaptureUrls(Map<String, Object> payload)`
- Consumes: `ProjectStorageAssetService.createSignedAssetUrl(String rawPath)`

- [ ] **Step 1: Write hydrator unit test**

Input:

```java
Map<String, Object> payload = Map.of(
    "guideContent", Map.of(
        "filming_guide", Map.of(
            "scenes", List.of(Map.of(
                "reference_captures", List.of(Map.of(
                    "image_path", "users/u/projects/p/reference-captures/g/scene-001-001.webp",
                    "image_url", "https://expired.example",
                    "timestamp_sec", 2.0,
                    "label", "00:02"
                ))
            ))
        )
    )
);
```

Assert:
- Returned payload still has `image_path`.
- Returned `image_url` is fresh URL from mocked storage service.
- Original map is not mutated if local style prefers copy-on-write.
- If `image_path` is missing, existing `image_url` remains unchanged.

- [ ] **Step 2: Implement hydrator**

Traversal requirements:
- Walk nested `Map<String, Object>` and `List<?>`.
- When a map has key `reference_captures` with list of maps:
  - For each capture map, read `image_path`.
  - If `image_path` is non-blank, call `createSignedAssetUrl`.
  - If signed URL is non-blank, set/overwrite `image_url`.
- Preserve unknown keys such as `reason`.

- [ ] **Step 3: Wire hydrator into generation response**

Find where `GenerationResponse` or guide preview maps are assembled. Apply hydrator immediately before returning external API response, not when persisting runtime callback.

Required behavior:
- Persisted JSON remains path-first.
- External API response gets fresh signed `image_url`.
- Future history API can call the same hydrator.

- [ ] **Step 4: Run tests**

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ReferenceCaptureUrlHydrator*' --tests '*ProjectGenerationService*' --tests '*ProjectRuntimeInternalService*'
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/phw/bukae-backend
git add api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlHydrator.java api-server/src/main/java/com/java/bukae/project/dto/response/GenerationResponse.java api-server/src/main/java/com/java/bukae/project/service/ProjectGenerationService.java api-server/src/test/java/com/java/bukae/project/service/ReferenceCaptureUrlHydratorTest.java
git commit -m "[bukae-backend] feat: 레퍼런스 캡쳐 URL 응답 보강"
```

---

### Task 7: Backend Pass-Through Regression for `image_path`

**Files:**
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java`

**Interfaces:**
- Consumes: runtime callback completion path.
- Produces: confidence that AI `image_path` persists unchanged.

- [ ] **Step 1: Extend existing pass-through test**

Add a generation completion payload containing:

```json
"reference_captures": [
  {
    "image_path": "users/u/projects/p/reference-captures/g/scene-001-001.webp",
    "timestamp_sec": 2.0,
    "label": "00:02",
    "reason": "대표 장면"
  }
]
```

Assert persisted artifact/result payload still contains `image_path`.

- [ ] **Step 2: Run focused test**

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ProjectRuntimeInternalService*'
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
cd /Users/phw/bukae-backend
git add api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java
git commit -m "[bukae-backend] feat: 레퍼런스 캡쳐 경로 보존 검증"
```

---

### Task 8: Frontend Contract Check Only

**Files:**
- Modify only if failing: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
- Modify only if needed: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts`

**Interfaces:**
- Consumes backend response `reference_captures[].image_url`.
- Keeps UI/PDF contract `referenceCaptures[].imageUrl`.

- [ ] **Step 1: Add or confirm mapper test**

Input API capture:

```ts
{
  image_path: 'users/u/projects/p/reference-captures/g/scene-001-001.webp',
  image_url: 'https://fresh-signed-url.example',
  timestamp_sec: 2,
  label: '00:02',
}
```

Expected view model:

```ts
{
  imageUrl: 'https://fresh-signed-url.example',
  timestampSec: 2,
  label: '00:02',
}
```

- [ ] **Step 2: Run frontend focused tests**

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm test -- generationMapper mapShootingGuideToViewModel shootingGuidePrintDocument
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit only if files changed**

```bash
cd /Users/phw/bukae_client
git add apps/bukae_analyze/lib/services/mappers/generationMapper.ts apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts
git commit -m "[bukae_analyze] feat: 레퍼런스 캡쳐 응답 계약 확인"
```

---

### Task 9: End-to-End Verification and Push

**Files:**
- No code file required unless a bug is found.

**Interfaces:**
- Validates AI + backend + frontend contract together.

- [ ] **Step 1: Verify git status in each repo**

```bash
cd /Users/phw/bukae-ai && git status --short
cd /Users/phw/bukae-backend && git status --short
cd /Users/phw/bukae_client && git status --short
```

Expected: only intended task changes or clean after commits.

- [ ] **Step 2: Run AI tests**

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_generation_reference_captures.py tests/test_runtime_entrypoints.py -q
```

- [ ] **Step 3: Run backend tests**

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ReferenceCaptureUrlHydrator*' --tests '*ProjectRuntimeInternalService*' --tests '*ProjectStorageAssetService*'
```

- [ ] **Step 4: Run frontend tests**

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm test -- generationMapper mapShootingGuideToViewModel shootingGuidePrintDocument
pnpm typecheck
```

- [ ] **Step 5: Manual smoke after deploy/restart**

Run one new generation and verify:
- AI logs show timestamp hints selected or fallback used.
- Stored generation JSON contains `image_path`.
- Backend API response contains fresh `image_url`.
- Step4 web scene cards show images.
- PDF export shows images under each scene.
- Reopen after prior signed URL TTL; API response still returns fresh `image_url`.

- [ ] **Step 6: Push with user confirmation where required**

Push AI/backend feature branches only after explicit user approval if targeting protected/main workflows.

---

## Self-Review

**Spec coverage:** Covered AI timestamp selection, duration max 1-4, fallback, ffmpeg/upload, Supabase `image_path`, backend signed URL rehydration, frontend compatibility, and future history API readiness.

**Placeholder scan:** No implementation step relies on “TBD” or unspecified behavior; exact files and expected tests are listed.

**Type consistency:** `image_path` is persisted/server-side; `image_url` remains frontend response/display contract. AI helper naming is consistent across tasks.

