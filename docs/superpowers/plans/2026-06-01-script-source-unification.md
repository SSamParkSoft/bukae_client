# Script Source Unification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 원본 영상 분석에서 `자막`/`나레이션`을 사용자-facing 산출물로 분리하지 않고, 의미 있는 나레이션 여부에 따라 단일 `script`와 내부 `script_source` 진단값을 만든다.

**Architecture:** `bukae-ai`의 benchmark transcript 정규화 계층에서 의미 있는 발화 판정과 반복 축약을 수행하고, API scene transcript에는 `script`, `script_source`, `script_source_reason`을 추가한다. `bukae_analyze`는 기존 `display_script`/`spoken_transcript`/`on_screen_text`를 계속 읽되 새 `script` 계약을 우선 읽도록 매퍼만 보강한다. 백엔드는 현재 검색상 강제 DTO가 보이지 않으므로 계약 검증만 수행하고 필요한 경우에만 후속 변경한다.

**Tech Stack:** Python 3.11+ unittest/pytest style in `bukae-ai`, TypeScript/Vitest in `bukae_client/apps/bukae_analyze`, Next.js Webpack build path.

---

## Scope Lock

이번 구현에 포함한다:

- 의미 있는 사람 발화가 있으면 `script_source = "narration"`.
- BGM, 효과음, 환경음, 웃음, 짧은 감탄, 반복음만 있으면 나레이션으로 보지 않는다.
- 의미 있는 나레이션이 없고 화면 자막이 있으면 `script_source = "subtitle"`.
- 반복 텍스트는 `[반복]`/`[중복]` 태그 대신 `...`로 자연스럽게 축약한다.
- 나레이션 영상의 무음/비발화 구간은 자막을 script에 억지로 섞지 않고 scene/directing context로 남긴다.

이번 구현에서 제외한다:

- A/B 화자 분리 또는 등장인물별 대사 구분
- 새 사용자-facing 디버그 패널
- 백엔드 DB schema 변경
- 장면별 나레이션/자막 혼합 script를 기본값으로 만드는 변경

## File Map

### bukae-ai

- Modify: `/Users/phw/bukae-ai/src/platform/benchmark/transcript_extraction.py`
  - 반복 축약을 `[반복]` 태그에서 `...` 형식으로 변경한다.
  - semantic speech 판정 helper를 추가한다.
  - transcript payload와 API scene transcript에 canonical `script` 및 source diagnostics를 추가한다.
- Modify: `/Users/phw/bukae-ai/tests/test_benchmark_transcript_extraction.py`
  - 반복 축약, BGM/효과음/감탄 제외, 자막 fallback, narrated silent section 동작을 테스트한다.
- Modify: `/Users/phw/bukae-ai/src/agent/prompts/generation/shared/generation_filming_guide_prompt.yaml`
  - generation 단계가 source analysis의 `script`를 단일 원본 스크립트 개념으로 해석하도록 문구를 보강한다.

### bukae_analyze

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
  - 새 `script`/`script_source` payload를 우선 읽고 기존 필드는 backward-compatible fallback으로 유지한다.
- Add or Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts`
  - 기존 테스트 파일이 있으면 그 파일에 추가하고, 없으면 새로 만든다.

### bukae-backend

- No planned code change.
- Validate with `rg` that DTO/persistence layer does not require separate narration/subtitle fields for this contract.

---

## Task 1: AI Transcript Contract Tests

**Files:**
- Modify: `/Users/phw/bukae-ai/tests/test_benchmark_transcript_extraction.py`

- [ ] **Step 1: Add tests for canonical script source classification**

Add these methods inside `BenchmarkTranscriptExtractionTest`:

```python
    def test_marks_meaningful_speech_as_narration_script_source(self):
        payload = normalize_benchmark_transcript_payload(
            {
                "segments": [
                    {
                        "type": "SPEECH",
                        "start_time_sec": 0,
                        "end_time_sec": 3,
                        "text": "이 크림은 바르고 나면 피부결이 바로 정돈돼요",
                        "confidence": "OBSERVED",
                    },
                    {
                        "type": "ON_SCREEN_TEXT",
                        "start_time_sec": 0,
                        "end_time_sec": 3,
                        "text": "피부결 정돈 크림",
                        "confidence": "OBSERVED",
                    },
                ]
            }
        )

        self.assertEqual(payload["script"], "이 크림은 바르고 나면 피부결이 바로 정돈돼요")
        self.assertEqual(payload["script_source"], "narration")
        self.assertIn("meaningful", payload["script_source_reason"])

    def test_uses_subtitle_when_audio_is_only_reaction_or_noise(self):
        payload = normalize_benchmark_transcript_payload(
            {
                "segments": [
                    {
                        "type": "SPEECH",
                        "start_time_sec": 0,
                        "end_time_sec": 1,
                        "text": "와 하하하",
                        "confidence": "OBSERVED",
                    },
                    {
                        "type": "ON_SCREEN_TEXT",
                        "start_time_sec": 0,
                        "end_time_sec": 3,
                        "text": "3초 만에 흡수되는 선크림",
                        "confidence": "OBSERVED",
                    },
                ]
            }
        )

        self.assertEqual(payload["script"], "3초 만에 흡수되는 선크림")
        self.assertEqual(payload["script_source"], "subtitle")
        self.assertIn("no meaningful narration", payload["script_source_reason"])

    def test_collapses_character_repetition_without_marker(self):
        payload = normalize_benchmark_transcript_payload(
            {
                "full_spoken_transcript": "하하하하하하하하하하",
                "segments": [
                    {
                        "type": "SPEECH",
                        "start_time_sec": 0,
                        "end_time_sec": 1,
                        "text": "하하하하하하하하하하",
                        "confidence": "OBSERVED",
                    }
                ],
            }
        )

        self.assertEqual(payload["full_spoken_transcript"], "하하하하하...")
        self.assertNotIn("[반복]", payload["full_spoken_transcript"])
        self.assertNotIn("[중복]", payload["full_spoken_transcript"])
```

- [ ] **Step 2: Add API scene transcript test for narrated silent sections**

Add this method inside `BenchmarkTranscriptExtractionTest`:

```python
    def test_narrated_video_keeps_silent_visual_section_as_scene_context(self):
        result = apply_transcript_payload_to_normalized_analysis(
            {
                "normalized_analysis_tabs": {
                    "scenes": [
                        {
                            "scene_number": 1,
                            "scene_role": "problem",
                            "visual_summary": "문제를 말로 제기하는 장면",
                        },
                        {
                            "scene_number": 2,
                            "scene_role": "proof",
                            "visual_summary": "제품 질감과 사용 장면을 말 없이 보여주는 장면",
                        },
                    ]
                }
            },
            {
                "segments": [
                    {
                        "type": "SPEECH",
                        "start_time_sec": 0,
                        "end_time_sec": 2,
                        "text": "왜 바르면 답답한 선크림만 있을까요",
                        "confidence": "OBSERVED",
                    },
                    {
                        "type": "ON_SCREEN_TEXT",
                        "start_time_sec": 3,
                        "end_time_sec": 5,
                        "text": "끈적임 없이 산뜻하게",
                        "confidence": "OBSERVED",
                    },
                ]
            },
        )

        transcript = result["benchmark_transcript"]
        self.assertEqual(transcript["script_source"], "narration")
        self.assertEqual(transcript["script"], "왜 바르면 답답한 선크림만 있을까요")

        scenes = result["benchmark_scene_transcripts"]["scenes"]
        self.assertEqual(scenes[0]["script_source"], "narration")
        self.assertEqual(scenes[0]["script"], "왜 바르면 답답한 선크림만 있을까요")
        self.assertEqual(scenes[1]["script_source"], "scene_context")
        self.assertEqual(scenes[1]["script"], "")
        self.assertIn("말 없이 보여주는 장면", scenes[1]["visual_summary"])
```

- [ ] **Step 3: Run the focused failing tests**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m pytest tests/test_benchmark_transcript_extraction.py -q
```

Expected before implementation: FAIL on missing `script`, `script_source`, `script_source_reason`, and marker-free repetition behavior.

---

## Task 2: AI Transcript Normalization Implementation

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/benchmark/transcript_extraction.py`

- [ ] **Step 1: Replace repetition marker constant with ellipsis contract**

Near the existing constants, change:

```python
_REPETITION_MARKER = "[반복]"
```

to:

```python
_REPETITION_MARKER = "..."
```

Keep `_REPETITION_MIN_REPEAT_COUNT`, `_REPETITION_KEEP_COUNT`, and `_REPETITION_MAX_NGRAM_WORDS` unchanged unless tests reveal an exact mismatch.

- [ ] **Step 2: Add semantic speech helper constants**

Add below the repetition constants:

```python
_NON_SEMANTIC_SPEECH_TOKENS = {
    "와",
    "오",
    "아",
    "어",
    "음",
    "흠",
    "하",
    "하하",
    "하하하",
    "ㅋㅋ",
    "ㅋㅋㅋ",
    "ㅎㅎ",
    "ㅎㅎㅎ",
}
_NON_SEMANTIC_AUDIO_TERMS = {
    "bgm",
    "브금",
    "음악",
    "효과음",
    "환경음",
    "잡음",
    "박수",
    "웃음",
}
```

- [ ] **Step 3: Add classification helpers near `_collapse_repeated_text`**

Add these functions before `_segments_contain_repetition_marker`:

```python
def _collapse_character_repetition(value: str) -> str:
    text = _string(value)
    if not text:
        return ""

    def replace(match: re.Match[str]) -> str:
        repeated = match.group(0)
        return repeated[:5] + "..."

    return re.sub(r"([가-힣ㅋㅎㅠㅜA-Za-z0-9])\1{5,}", replace, text)


def _semantic_speech_texts(segments: list[dict[str, Any]]) -> list[str]:
    return [segment["text"] for segment in segments if segment.get("type") == "SPEECH" and _is_meaningful_speech(segment["text"])]


def _is_meaningful_speech(value: Any) -> bool:
    text = _collapse_character_repetition(_string(value)).replace("...", " ")
    normalized = re.sub(r"[^0-9A-Za-z가-힣\s]", " ", text).strip().lower()
    if not normalized:
        return False
    tokens = [token for token in normalized.split() if token]
    if not tokens:
        return False
    if all(token in _NON_SEMANTIC_SPEECH_TOKENS or token in _NON_SEMANTIC_AUDIO_TERMS for token in tokens):
        return False
    semantic_tokens = [
        token
        for token in tokens
        if token not in _NON_SEMANTIC_SPEECH_TOKENS and token not in _NON_SEMANTIC_AUDIO_TERMS
    ]
    return sum(len(token) for token in semantic_tokens) >= 6
```

- [ ] **Step 4: Update `_collapse_repeated_text` to use character repetition cleanup**

Change the start and return path of `_collapse_repeated_text` so it reads:

```python
def _collapse_repeated_text(value: str) -> str:
    text = _collapse_character_repetition(" ".join(_string(value).split()))
    if not text:
        return text
    words = text.split()
    if len(words) < _REPETITION_MIN_REPEAT_COUNT:
        return text
```

Keep the existing n-gram loop, but verify the append line remains:

```python
            output.append(_REPETITION_MARKER)
```

With `_REPETITION_MARKER = "..."`, phrase repetition becomes natural ellipsis instead of `[반복]`.

- [ ] **Step 5: Add transcript-level source classification in `normalize_benchmark_transcript_payload`**

In `normalize_benchmark_transcript_payload`, replace:

```python
spoken_texts = [segment["text"] for segment in segments if segment["type"] == "SPEECH"]
screen_texts = [segment["text"] for segment in segments if segment["type"] == "ON_SCREEN_TEXT"]
```

with:

```python
spoken_texts = [segment["text"] for segment in segments if segment["type"] == "SPEECH"]
semantic_spoken_texts = _semantic_speech_texts(segments)
screen_texts = [segment["text"] for segment in segments if segment["type"] == "ON_SCREEN_TEXT"]
```

Then before the returned dict, add:

```python
full_on_screen_text = _string_list(payload.get("full_on_screen_text")) or screen_texts
clean_screen_texts = _dedupe_texts(full_on_screen_text)
raw_full_spoken = _collapse_repeated_text(_string(payload.get("full_spoken_transcript")))
derived_full_spoken = _join_texts(spoken_texts, separator=" ")
semantic_script = _join_texts(semantic_spoken_texts, separator=" ")
subtitle_script = _join_texts(clean_screen_texts, separator=", ")
if semantic_script:
    script = semantic_script
    script_source = "narration"
    script_source_reason = "meaningful narration detected"
elif subtitle_script:
    script = subtitle_script
    script_source = "subtitle"
    script_source_reason = "no meaningful narration; using on-screen text"
elif derived_full_spoken or raw_full_spoken:
    script = derived_full_spoken or raw_full_spoken
    script_source = "uncertain"
    script_source_reason = "speech-like audio detected but semantic narration was uncertain"
else:
    script = ""
    script_source = "none"
    script_source_reason = "no meaningful narration or on-screen text"
```

Update the returned dict to include:

```python
        "full_spoken_transcript": derived_full_spoken or raw_full_spoken,
        "full_on_screen_text": clean_screen_texts,
        "script": script,
        "script_source": script_source,
        "script_source_confidence": "high" if script_source in {"narration", "subtitle"} else "low",
        "script_source_reason": script_source_reason,
```

- [ ] **Step 6: Update `_build_api_scene_transcripts` scene script behavior**

In `_build_api_scene_transcripts`, replace the local speech/screen script block:

```python
        speech = _dedupe_texts(segment["text"] for segment in group if segment["type"] == "SPEECH")
        screen_text = _dedupe_texts(segment["text"] for segment in group if segment["type"] == "ON_SCREEN_TEXT")
        spoken_transcript = _join_texts(speech, separator=" ")
        display_script = spoken_transcript or _join_texts(screen_text, separator=", ")
```

with:

```python
        speech = _dedupe_texts(segment["text"] for segment in group if segment["type"] == "SPEECH")
        semantic_speech = _dedupe_texts(
            segment["text"] for segment in group if segment["type"] == "SPEECH" and _is_meaningful_speech(segment["text"])
        )
        screen_text = _dedupe_texts(segment["text"] for segment in group if segment["type"] == "ON_SCREEN_TEXT")
        spoken_transcript = _join_texts(speech, separator=" ")
        if transcript.get("script_source") == "narration":
            script = _join_texts(semantic_speech, separator=" ")
            script_source = "narration" if script else "scene_context"
            script_source_reason = "scene has meaningful narration" if script else "narrated source video; this scene is visual or non-verbal"
            display_script = script
        else:
            script = _join_texts(screen_text, separator=", ") or spoken_transcript
            script_source = _string(transcript.get("script_source")) or ("subtitle" if script else "none")
            script_source_reason = _string(transcript.get("script_source_reason"))
            display_script = script
```

Add these keys in each API scene dict:

```python
                "script": script,
                "script_source": script_source,
                "script_source_reason": script_source_reason,
```

Keep existing `spoken_transcript`, `on_screen_text`, `display_script`, and `transcript_availability` for compatibility.

- [ ] **Step 7: Run AI tests**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m pytest tests/test_benchmark_transcript_extraction.py -q
```

Expected: PASS.

- [ ] **Step 8: Commit AI normalization slice**

Run:

```bash
cd /Users/phw/bukae-ai
git status --short
git add -- src/platform/benchmark/transcript_extraction.py tests/test_benchmark_transcript_extraction.py
git commit -m "[bukae-ai] feat: 스크립트 출처 판정 정규화"
```

---

## Task 3: Generation Prompt Contract Update

**Files:**
- Modify: `/Users/phw/bukae-ai/src/agent/prompts/generation/shared/generation_filming_guide_prompt.yaml`
- Modify or add tests only if the repo has prompt snapshot tests covering this prompt.

- [ ] **Step 1: Update source script wording**

In the prompt section that currently says narration and subtitle should not repeat each other, add this rule near `[스크립트 작성 규칙]`:

```yaml
  - 원본 영상 분석의 script는 원본의 의미 전달 스크립트입니다. source diagnostics가 script_source=narration이면 원본 나레이션을 기준으로 삼고, 나레이션이 없는 장면은 말 없는 촬영 의도/화면 연출로 해석하세요.
  - source diagnostics가 script_source=subtitle이면 원본은 자막 중심 영상입니다. 이 경우 script를 화면 자막 기반 원본 스크립트로 보고 촬영가이드에 반영하세요.
  - BGM, 효과음, 웃음, 짧은 감탄은 원본 나레이션으로 취급하지 마세요. 이런 오디오는 분위기/리듬 단서로만 활용하세요.
```

Do not remove final output fields `narration` and `subtitle_text` yet unless generation artifact tests prove those fields are no longer part of the downstream shooting guide contract. This task is about source-analysis script unification, not removing generated shooting-guide scene fields.

- [ ] **Step 2: Search for tests that assert prompt text**

Run:

```bash
cd /Users/phw/bukae-ai
rg -n "generation_filming_guide_prompt|자막과 나레이션|스크립트 작성 규칙|subtitle_text" tests src
```

Expected: identify whether prompt snapshots or validators need updating. If matching tests fail after Step 3, update only the exact expected text fixtures.

- [ ] **Step 3: Run generation-focused tests**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m pytest tests/test_generation_filming_guide.py tests/test_generation_llm_guide.py -q
```

Expected: PASS or fixture-only failure that references the new prompt wording.

- [ ] **Step 4: Commit prompt slice**

Run:

```bash
cd /Users/phw/bukae-ai
git status --short
git add -- src/agent/prompts/generation/shared/generation_filming_guide_prompt.yaml
git commit -m "[bukae-ai] feat: 원본 스크립트 출처 규칙 반영"
```

---

## Task 4: Frontend Mapper Compatibility

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
- Modify or Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts`

- [ ] **Step 1: Add frontend mapper tests**

If `generationMapper.test.ts` exists, append these tests using the existing import style. If it does not exist, create it with the existing project Vitest conventions:

```ts
import { describe, expect, it } from 'vitest'
import { mapGenerationPayloadToShootingGuide } from './generationMapper'

describe('mapGenerationPayloadToShootingGuide script source compatibility', () => {
  it('prefers canonical script over separated narration and subtitle fields', () => {
    const guide = mapGenerationPayloadToShootingGuide({
      scenes: [
        {
          scene_number: 1,
          subject: '제품 소개',
          script: '이 크림은 바르면 바로 산뜻해요',
          script_source: 'narration',
          narration: '구형 나레이션',
          subtitle_text: '구형 자막',
        },
      ],
    })

    expect(guide.scenes[0]?.audioScript).toBe('이 크림은 바르면 바로 산뜻해요')
    expect(guide.scenes[0]?.audioNarration).toBe('이 크림은 바르면 바로 산뜻해요')
    expect(guide.scenes[0]?.subtitleScript).toBe('구형 자막')
  })

  it('keeps subtitle fallback when canonical script is subtitle-sourced', () => {
    const guide = mapGenerationPayloadToShootingGuide({
      scenes: [
        {
          scene_number: 1,
          subject: '자막 중심 장면',
          script: '3초 만에 흡수되는 선크림',
          script_source: 'subtitle',
          subtitle_text: '구형 자막',
        },
      ],
    })

    expect(guide.scenes[0]?.audioScript).toBe('3초 만에 흡수되는 선크림')
    expect(guide.scenes[0]?.subtitleScript).toBe('3초 만에 흡수되는 선크림')
  })
})
```

If the actual exported function name is different, inspect `generationMapper.ts` exports and adapt the import to the existing public mapper. Keep the assertions on the resulting scene fields equivalent.

- [ ] **Step 2: Run the focused failing mapper test**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm vitest run lib/services/mappers/generationMapper.test.ts
```

Expected before implementation: FAIL because canonical `script`/`script_source` is not preferred.

- [ ] **Step 3: Update scene mapping to prefer canonical script**

In `mapSceneToGuideScene` or the local equivalent around existing reads:

```ts
const narration = readString(scene, ['narration', 'audio_script', 'audioScript', 'voice_over', 'voiceOver', 'voiceover', 'dialogue', 'must_say'])
const caption = readString(scene, ['subtitle_text', 'subtitleText', 'caption', 'subtitle_script', 'subtitleScript', 'subtitle', 'on_screen_text', 'onScreenText'])
```

add canonical reads:

```ts
const canonicalScript = readString(scene, ['script', 'display_script', 'displayScript'])
const scriptSource = readString(scene, ['script_source', 'scriptSource'])
```

Then update the returned fields so the source-aware script wins:

```ts
const sourceAwareNarration = scriptSource === 'narration' && canonicalScript ? canonicalScript : narration
const sourceAwareCaption = scriptSource === 'subtitle' && canonicalScript ? canonicalScript : caption
const fallbackScript = canonicalScript || sourceAwareNarration || sourceAwareCaption
```

Use these values in the returned scene:

```ts
audioScript: sourceAwareNarration || fallbackScript,
subtitleScript: sourceAwareCaption,
audioNarration: sourceAwareNarration,
```

Keep all existing fallback fields and existing return shape.

- [ ] **Step 4: Run mapper tests**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm vitest run lib/services/mappers
```

Expected: PASS.

- [ ] **Step 5: Run typecheck**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit frontend mapper slice**

Run:

```bash
cd /Users/phw/bukae_client
git status --short
git add -- apps/bukae_analyze/lib/services/mappers/generationMapper.ts apps/bukae_analyze/lib/services/mappers/generationMapper.test.ts
git commit -m "[bukae_analyze] feat: 단일 스크립트 매핑 반영"
```

---

## Task 5: Backend Contract Verification

**Files:**
- No planned modification.

- [ ] **Step 1: Search backend for hard-coded separated script fields**

Run:

```bash
cd /Users/phw/bukae-backend
rg -n "narration|subtitle|subtitleScript|audioScript|display_script|script_source|spoken_transcript|on_screen_text" src
```

Expected: either no output or only pass-through/raw JSON handling. If DTOs enforce separate required fields, stop and create a backend mini-plan before editing.

- [ ] **Step 2: Verify backend tests only if matching files exist**

Run:

```bash
cd /Users/phw/bukae-backend
./gradlew test
```

Expected: PASS in Java 21 environment. If Java 21 is missing, report the exact Java version blocker and do not claim backend verification passed.

---

## Task 6: Cross-Repo Verification And Retrospective

**Files:**
- Modify if needed: `/Users/phw/bukae_client/docs/superpowers/specs/2026-06-01-script-source-unification-design.md`
- Modify if needed: `/Users/phw/bukae_client/docs/superpowers/plans/2026-06-01-script-source-unification.md`

- [ ] **Step 1: Run final AI focused verification**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m pytest tests/test_benchmark_transcript_extraction.py tests/test_generation_filming_guide.py tests/test_generation_llm_guide.py -q
```

Expected: PASS.

- [ ] **Step 2: Run final frontend verification**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm vitest run lib/services/mappers
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 3: Run Webpack production build if frontend user-facing behavior changed**

Run:

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze build
```

Expected: PASS using the established Webpack path. Do not switch to Turbopack.

- [ ] **Step 4: Summarize verification and risks**

Prepare a final Korean handoff with:

```text
변경 요약:
- bukae-ai: ...
- bukae_analyze: ...
- bukae-backend: ...

검증 통과:
- ...

시도했지만 막힌 검증:
- ...

남은 리스크:
- 의미 있는 발화 판정은 휴리스틱이므로 실제 영상 샘플로 threshold 조정 가능성이 있음.
- 화자 A/B 분리는 이번 범위에서 제외함.

커밋:
- bukae-ai: ...
- bukae_analyze: ...
```

- [ ] **Step 5: Run the required retrospective**

Add this to the final handoff:

```text
짧은 회고:
- 잘 된 점:
- 예상보다 오래 걸린 점:
- 반복하지 말아야 할 점:
- 다음부터 standing rule로 둘 점:
```

Only promote a standing rule into AGENTS.md if it is broadly reusable and the user approves that rule change.
