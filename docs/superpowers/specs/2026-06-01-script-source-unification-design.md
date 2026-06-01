# Script Source Unification Design

Date: 2026-06-01
Status: Approved for implementation planning

## Goal

Unify the user-facing analysis output for source-video verbal content into one field: `script`.

The system should no longer present source-video analysis as separate "subtitle" and "narration" outputs. It should decide which source carries the video's meaningful verbal message, then expose a single script that downstream shooting-guide generation can use.

## User Intent

When a user submits a video URL, Bukae should analyze how the original video communicates:

- If the video has meaningful human narration, the `script` should come from that narration.
- If the video has no meaningful narration, the `script` should come from on-screen subtitles/captions.
- If a narrated video has silent or non-narrated sections, those sections should not force subtitle text into `script`. They should be interpreted as visual scene intent and converted into shooting guidance.

The final purpose is not to create an advertising planning summary at this step. The purpose is to extract the original video's meaningful verbal script and preserve non-verbal sections as scene/directing signals for the shooting guide.

## Definitions

### Meaningful Narration

Meaningful narration is human speech that communicates semantic content: words, phrases, or sentences that explain, persuade, introduce, compare, react with meaning, or call the viewer to action.

The following should not count as meaningful narration by themselves:

- BGM
- sound effects
- environmental noise
- laughter or reaction sounds without meaningful wording
- short exclamations such as "와", "오", "아"
- repeated filler sounds or syllables

### Subtitle-Only Video

A video is subtitle-only when it has no meaningful narration and relies on visible text, captions, or overlays to communicate the script-like message.

Audio may still exist in a subtitle-only video. BGM, effects, ambient sound, or non-semantic reactions do not make the video narrated.

### Script

`script` is the single user-facing textual output representing the original video's meaningful verbal message.

Depending on source classification:

- narrated video: `script` is derived from narration
- subtitle-only video: `script` is derived from subtitles/captions
- uncertain video: `script` should use the strongest available semantic source, while internal diagnostics record uncertainty

## Recommended Approach

Use semantic speech classification before choosing the script source.

Avoid a simple "audio transcript exists equals narration" rule, because BGM, effects, laughter, and short reactions can be mistaken for narration. Also avoid scene-by-scene mixing as the default, because narrated source videos should keep narration as the script while silent sections become visual/directing guidance.

The recommended classification is:

1. Collect narration transcript candidates and subtitle/caption candidates internally.
2. Normalize repeated or noisy transcript fragments.
3. Determine whether transcript candidates contain enough meaningful speech.
4. If meaningful narration exists, set `script_source` internally to `narration`.
5. If meaningful narration does not exist but subtitle/caption text exists, set `script_source` internally to `subtitle`.
6. If neither source contains useful semantic content, set `script_source` internally to `none` or `uncertain`.

## Output Contract

User-facing analysis and AI planning surfaces should expose one conceptual field:

- `script`

Internal analysis may keep diagnostics:

- `script_source`: `narration | subtitle | none | uncertain`
- `script_source_confidence`: confidence score or enum
- `script_source_reason`: short reason for classification
- narration candidate text
- subtitle candidate text

Diagnostics are for debugging, QA, and future quality tuning. They do not need to be shown in the primary user interface unless a debugging/admin surface requires them.

## Narrated Video Behavior

For videos with meaningful narration:

- `script` should be based on narration.
- BGM, effects, laughter, and filler should not be treated as the script.
- Silent/non-narrated sections should be represented as scene intent, not merged into the script from subtitles by default.
- If a silent section has important on-screen text, that text may inform scene intent or shooting guidance, but it should not override the narration-centered script model.

Example interpretation:

- Opening narration introduces the problem.
- Middle silent section shows product texture/use/result.
- Ending narration gives CTA.

The output should keep the spoken opening and ending in `script`, while the middle section becomes guidance such as: show the product close-up without narration; use hand movement, reaction, subtitle overlay, or transition to convey the proof visually.

## Subtitle-Only Video Behavior

For videos without meaningful narration:

- `script` should be based on on-screen subtitle/caption text.
- BGM and effects should be treated as audio mood or pacing signals, not narration.
- Repeated decorative text, non-semantic overlays, or UI noise should be filtered out where possible.

## Repetition Cleanup

Repeated syllables or characters should be shortened naturally in the script.

Do not expose analysis tags such as `[중복]`.

Examples:

- `하하하하하하하하하하` -> `하하하하하...`
- `ㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋ` -> `ㅋㅋㅋㅋ...`

The goal is readable script text, not a forensic transcript.

## Data Flow

1. Video analysis extracts audio/transcript and visual subtitle/caption candidates.
2. A script-source classifier determines whether the video has meaningful narration.
3. The analysis result stores or passes one canonical `script` plus internal source diagnostics.
4. Planning/generation prompts consume `script` as the source-video script concept.
5. Shooting-guide generation uses non-narrated sections as scene/directing context when relevant.

## Affected Areas

Expected implementation areas:

- `bukae-ai`
  - analysis normalization
  - prompt contracts that currently mention separate narration/subtitle outputs
  - validators for script/source classification
  - tests for BGM/reaction/no-narration cases
- `bukae_client/apps/bukae_analyze`
  - mappers that currently accept or display narration/subtitle script fields
  - view models using script preview or scene transcript data
  - UI copy if it exposes separate narration/subtitle concepts
- `bukae-backend`
  - only if DTOs or persisted payload contracts explicitly require separate narration/subtitle fields

## Error Handling And Ambiguity

When classification is uncertain:

- prefer not to label BGM/effects as narration
- use subtitle/caption text if it clearly carries the video's message
- keep an internal reason explaining the uncertainty
- avoid presenting uncertainty noise to the normal user unless the product intentionally exposes it

## Testing Strategy

Add focused tests around stable contract behavior:

- narrated video with BGM also present -> `script_source = narration`
- BGM/effects only with visible captions -> `script_source = subtitle`
- laughter/exclamation-heavy audio with captions -> `script_source = subtitle`
- narrated video with silent visual section -> `script` remains narration-centered; silent section appears as scene/directing context
- repeated characters -> cleaned with ellipsis and no `[중복]`

For frontend, add mapper/view-model tests where existing test patterns support them. For AI worker, add prompt/normalization/validator tests around classification and repetition cleanup.

## Out Of Scope

- Rebuilding the entire video extraction pipeline
- Exposing a new user-facing debug panel for source classification
- Mixing narration and subtitle line-by-line as the default script model
- Treating all audio presence as narration

## Open Implementation Notes

- The exact confidence threshold should be chosen after inspecting existing transcript quality and available analysis signals.
- Existing downstream fields may need backward-compatible reads while the canonical concept moves to `script`.
- If backend persistence currently stores raw analysis payloads without strict DTO fields, backend changes may be minimal.
