# Legacy Reference Capture Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore reference images for legacy projects that persisted only an expired Supabase signed `image_url`, without guessing filenames or rewriting JSONB.

**Architecture:** Backend performs read-time compatibility. It validates a legacy signed URL against configured Supabase origin and bucket, extracts the exact object path once, and signs that path again. Current `image_path` remains authoritative. Frontend treats each failed image as a local presentation failure and keeps the rest of the scene usable. AI storage naming remains unchanged and is verification-only.

**Tech Stack:** Java/Spring Boot, Supabase Storage REST API, URI parsing, JUnit/Mockito, Next.js/React, Vitest/Testing Library, Playwright, Python/pytest for AI contract verification.

## Global Constraints

- Never derive a path from scene number, capture index, label, timestamp, or nearby filenames.
- Never replace `scene-005-01.webp` with an existing `scene-005-03.webp`.
- Accept only the configured Supabase origin, configured bucket, and `/storage/v1/object/sign/{bucket}/{objectPath}` route.
- Strip query and fragment. Percent-decode exactly once.
- Reject malformed URI, wrong origin, wrong bucket, empty path, `.`/`..`, backslash, encoded traversal, and double encoding.
- If signing fails, remove the stale `image_url` from the response instead of returning a known-expired URL.
- No JSONB migration or bulk backfill.
- AI repository receives no production code change.
- Backend owns URL recovery; Frontend never consumes `image_path` to build a URL.

---

## Task 1: Build and test the exact signed-URL path resolver

**Files:**

- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlPathResolver.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ReferenceCaptureUrlPathResolverTest.java`

- [ ] Write parameterized tests first for these accepted inputs:

```text
https://{configured-host}/storage/v1/object/sign/bukae-project-artifacts/projects/{project}/generations/{generation}/reference-captures/scene-002-01.webp?token=...
https://{configured-host}/storage/v1/object/sign/bukae-project-artifacts/projects%2F{project}%2Fgenerations%2F{generation}%2Freference-captures%2Fscene-002-01.webp?token=...
```

Both return the same exact decoded object key:

```text
projects/{project}/generations/{generation}/reference-captures/scene-002-01.webp
```

- [ ] Add rejection tests for:

  - `http` when configured origin is `https`;
  - different host or explicit different port;
  - public/download routes instead of `/object/sign/`;
  - different bucket;
  - valid same-bucket key belonging to a different project or generation request;
  - raw or encoded `..`, encoded slash used for traversal, and backslash;
  - `%252e%252e` and any residual percent escape after one decode;
  - missing object key, user info, fragment-only tricks, malformed URI.

- [ ] Implement this small surface:

```java
public final class ReferenceCaptureUrlPathResolver {
    public Optional<String> resolve(
            String rawSignedUrl,
            UUID expectedProjectId,
            UUID expectedGenerationRequestId
    );

    public boolean isExpectedObjectPath(
            String objectPath,
            UUID expectedProjectId,
            UUID expectedGenerationRequestId
    );
}
```

Constructor inputs are the configured `app.supabase.url` and `app.supabase.storage-bucket`, allowing plain unit construction. Use `java.net.URI` and `UriUtils.decode`; add no dependency.

Validation sequence:

1. Parse configured origin and candidate URI.
2. Require exact lowercased scheme, host, and effective port; reject user info.
3. Read `getRawPath()` so decoding is under application control.
4. Require raw route prefix `/storage/v1/object/sign/`.
5. Split the first segment as bucket; decode it once and compare exactly.
6. Decode the remaining object key once.
7. Reject blank key, leading slash, backslash, empty/`.`/`..` segments, or residual `%HH` escape.
8. Require exact prefix `projects/{expectedProjectId}/generations/{expectedGenerationRequestId}/reference-captures/` and one non-empty filename segment after it.
9. Return the decoded key unchanged.

- [ ] Run test and confirm it fails before implementation, then passes.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ReferenceCaptureUrlPathResolverTest'
```

- [ ] Commit.

```bash
git add api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlPathResolver.java \
  api-server/src/test/java/com/java/bukae/project/service/ReferenceCaptureUrlPathResolverTest.java
git commit -m "[backend] feat: 레거시 캡처 URL 경로 검증 추가"
```

---

## Task 2: Recover legacy URL-only captures in the shared hydrator

**Files:**

- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlHydrator.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ReferenceCaptureUrlHydratorTest.java`

- [ ] Replace the current test `image_path가 없으면 기존 image_url을 유지해야 한다`. The old behavior is the bug.

- [ ] Add tests for:

  - current `image_path`: sign it only when it matches the expected project/generation prefix and never inspect legacy URL;
  - URL-only legacy capture: resolve exact path, sign it, and return fresh `image_url`;
  - same-bucket `image_path` or legacy URL for another project/generation: remove `image_url` and never call Storage signing;
  - resolver rejection: remove `image_url` but preserve timestamp/label/reason;
  - resolved path but Storage signing returns blank: remove `image_url`;
  - mixed capture list: one bad entry does not drop or mutate other entries;
  - nested `guideContent.filming_guide.scenes[].reference_captures` remains recursively supported.

- [ ] Implement one path selection branch:

```java
String imagePath = stringValue(captureMap.get(IMAGE_PATH_KEY));
if (StringUtils.hasText(imagePath)
        && !pathResolver.isExpectedObjectPath(imagePath, projectId, generationRequestId)) {
    imagePath = "";
}
if (!StringUtils.hasText(imagePath)) {
    imagePath = pathResolver.resolve(
                    stringValue(captureMap.get(IMAGE_URL_KEY)),
                    projectId,
                    generationRequestId
            )
            .orElse("");
}

if (StringUtils.hasText(imagePath)) {
    String signedUrl = projectStorageAssetService.createSignedAssetUrl(imagePath);
    if (StringUtils.hasText(signedUrl)) {
        captureMap.put(IMAGE_PATH_KEY, imagePath);
        captureMap.put(IMAGE_URL_KEY, signedUrl);
    } else {
        captureMap.remove(IMAGE_URL_KEY);
    }
} else {
    captureMap.remove(IMAGE_URL_KEY);
}
```

This is response hydration only. Do not persist the recovered `image_path` back to JSONB.

Change the hydrator public signature to require context:

```java
public Map<String, Object> hydrateReferenceCaptureUrls(
        Map<String, Object> payload,
        UUID projectId,
        UUID generationRequestId
)
```

No context-free overload is retained; every signing call must prove project and generation ownership.

- [ ] Verify.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ReferenceCaptureUrlHydratorTest' \
  --tests '*ReferenceCaptureUrlPathResolverTest'
```

- [ ] Commit.

```bash
git add api-server/src/main/java/com/java/bukae/project/service/ReferenceCaptureUrlHydrator.java \
  api-server/src/test/java/com/java/bukae/project/service/ReferenceCaptureUrlHydratorTest.java
git commit -m "[backend] fix: 구형 촬영가이드 캡처 재서명"
```

---

## Task 3: Protect both generation and history read paths

**Files:**

- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectGenerationServiceTest.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectHistoryServiceTest.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectGenerationService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectHistoryService.java`

- [ ] Add a legacy URL-only guide fixture to each service test. Verify each service calls the hydrator with the exact owned `projectId` and selected `generationRequestId`, then prove the outward response contains the fresh URL.

- [ ] Add an unavailable fixture where the hydrator removes `image_url`; prove the overall generation/history response still succeeds and retains the rest of the scene.

- [ ] Update both existing hydrator calls to pass context. `ProjectGenerationService.getGeneration` already owns both IDs. `ProjectHistoryService.extractGuidePreview(projectId, generationRequestId)` already owns both IDs. Do not add URL parsing to either service.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*ProjectGenerationServiceTest' \
  --tests '*ProjectHistoryServiceTest' \
  --tests '*ReferenceCaptureUrl*'
```

- [ ] Commit production call-site and regression tests together.

```bash
git add api-server/src/test/java/com/java/bukae/project/service/ProjectGenerationServiceTest.java \
  api-server/src/test/java/com/java/bukae/project/service/ProjectHistoryServiceTest.java \
  api-server/src/main/java/com/java/bukae/project/service/ProjectGenerationService.java \
  api-server/src/main/java/com/java/bukae/project/service/ProjectHistoryService.java
git commit -m "[backend] test: 캡처 복구 조회 경로 보호"
```

---

## Task 4: Add a local Frontend image failure state

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/shootingGuide/ui/SceneCard/index.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/shootingGuide/ui/SceneCard/index.test.ts`
- Inspect only: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
- Modify test: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts`

- [ ] Add mapper regression first: an API capture without `image_url` is omitted; mapper never reads `image_path` or constructs a URL.

- [ ] Add carousel UI tests:

  - successful image renders unchanged;
  - `error` event replaces the broken image with a same-aspect fallback labeled `레퍼런스 이미지를 불러오지 못했습니다`;
  - another capture remains navigable and renders normally;
  - changing `captures` clears stale failure state;
  - no derived filename or path appears in rendered attributes.

- [ ] Track failed image URLs locally:

```ts
const [failedCaptureUrls, setFailedCaptureUrls] = useState<Set<string>>(() => new Set())
const activeCaptureFailed = failedCaptureUrls.has(activeCapture.imageUrl)
```

On `onError`, clone the set and add only the active URL. Render the existing aspect-ratio frame with an accessible text fallback. Keep carousel controls available so a failed capture cannot trap the user.

- [ ] Reset the failure set when the `captures` prop identity changes. Keep `activeIndex` reset behavior.

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm exec vitest run \
  features/shootingGuide/ui/SceneCard/index.test.ts \
  lib/services/mappers/generationMapper.test.ts \
  features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts
```

- [ ] Commit.

```bash
cd /Users/phw/bukae_client
git add apps/bukae_analyze/features/shootingGuide/ui/SceneCard \
  apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts
git commit -m "[analyze] fix: 레퍼런스 이미지 실패 fallback 추가"
```

---

## Task 5: Verify the AI persistence contract without changing it

**Files:**

- Inspect only: `/Users/phw/bukae-ai/src/platform/generation/reference_captures.py`
- Inspect only: `/Users/phw/bukae-ai/src/platform/activities/generation_activities.py`
- Inspect only: `/Users/phw/bukae-ai/src/platform/workflows/persistence_payloads.py`
- Inspect only: `/Users/phw/bukae-ai/tests/test_generation_reference_captures.py`
- Inspect only: `/Users/phw/bukae-ai/tests/test_project_persistence_payloads.py`

- [ ] Confirm canonical object key remains:

```text
projects/{project_id}/generations/{generation_request_id}/reference-captures/scene-{scene_number:03d}-{capture_index:02d}.webp
```

- [ ] Confirm `generation_activities.py` attaches captures before returning the generation result, and `persistence_payloads.py` preserves the whole result under `payload` without normalizing capture fields.

- [ ] Run existing contract checks, then a no-file-change assertion proving both fields survive the persistence builder.

```bash
cd /Users/phw/bukae-ai
./venv/bin/python scripts/check_agent_docs.py
./venv/bin/python -m pytest -q \
  tests/test_generation_reference_captures.py \
  tests/test_project_persistence_payloads.py
./venv/bin/python - <<'PY'
from src.platform.workflows.persistence_payloads import build_generation_result_persistence_payload

capture = {
    "image_path": "projects/project-1/generations/generation-1/reference-captures/scene-001-01.webp",
    "image_url": "https://example.test/fresh-signed-url",
}
result = {
    "guideContent": {
        "filming_guide": {
            "scenes": [{"reference_captures": [capture]}],
        },
    },
}
payload = build_generation_result_persistence_payload("project-1", "generation-1", result)
persisted = payload["payload"]["guideContent"]["filming_guide"]["scenes"][0]["reference_captures"][0]
assert persisted == capture
PY
```

- [ ] Expected result: pass with `git status --short` unchanged. Do not create an AI commit.

---

## Task 6: Cross-repository acceptance and rollout

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/mock-api/src/main.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/shooting-guide.spec.ts`

- [ ] Add a mock completed-project guide with two captures: one valid mock image and one deliberate `404`. Assert the valid image renders, the failed image shows the local fallback, and scene text remains usable.

- [ ] Run Frontend E2E only on isolated ports from the Pricing/Settings plan. Confirm port `3002` owner is unchanged.

```bash
cd /Users/phw/bukae_client
lsof -nP -iTCP:3002 -sTCP:LISTEN > /tmp/bukae-port-3002-before.txt || true
E2E_ANALYZE_PORT=3302 \
MOCK_API_PORT=4410 \
E2E_ANALYZE_ORIGIN=http://localhost:3302 \
pnpm --filter bukae_analyze exec playwright test e2e/specs/shooting-guide.spec.ts
lsof -nP -iTCP:3002 -sTCP:LISTEN > /tmp/bukae-port-3002-after.txt || true
diff -u /tmp/bukae-port-3002-before.txt /tmp/bukae-port-3002-after.txt
```

- [ ] Run final Backend and Frontend checks.

```bash
cd /Users/phw/bukae-backend
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test --tests '*ReferenceCaptureUrl*' \
  --tests '*ProjectGenerationServiceTest' \
  --tests '*ProjectHistoryServiceTest'

cd /Users/phw/bukae_client
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze lint
pnpm --filter bukae_analyze exec next build --webpack
```

- [ ] After Backend deployment, open one known June 26 legacy project in staging/production and verify browser Network now requests a newly signed URL with `200`, not the expired token with `400`.

- [ ] If response has no image after deployment, inspect only that capture's original `image_url` and Storage object existence. Do not infer a replacement object. Missing object becomes a targeted regeneration/support case.

- [ ] Deployment order: Backend recovery first, then Frontend fallback. AI deployment is unnecessary.
