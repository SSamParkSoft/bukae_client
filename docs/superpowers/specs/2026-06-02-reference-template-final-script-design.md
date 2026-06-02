# Reference Template Final Script Design

## Goal

Reference template generation must separate script authority from AI guide generation.

The script shown in step4, PDF, and shotlist must come from the user's final step3 edited framework. AI must not regenerate, expand, restore, or reinterpret script text after the user has edited it.

## Current Problem

The current flow lets original script text survive in multiple places:

- `displayFramework`
- `generationContext.sceneOutline`
- server generated `script_markdown`
- `script_payload.narration_track`
- `script_payload.subtitle_track`
- guide preview scene fields

Because step4 and PDF can consume generated script surfaces, deleted text can reappear even when the user removed it in step3.

## Source Of Truth

For reference template mode, the authoritative script source is:

```ts
referenceTemplatePayload.displayFramework[].body
```

This is the final user-edited script scene list.

AI-generated response fields are authoritative only for shooting guide fields, not script fields.

## Responsibilities

### AI Preparation

AI may:

- identify script scenes
- identify replaceable slots
- provide slot source location metadata
- provide scene timing, role, and transition hints

AI must not own final script text after the user edits it.

### Frontend Step3

Frontend owns user editing:

- replace AI slots with user input
- add custom slots from selected visible text
- delete selected visible text
- remove a scene when requested
- undo local edits before submit

The visible text after slot substitution is the editing surface.

### Generation Step4

AI may generate:

- subject / visual guide
- shot type
- camera
- must show
- director comment
- emotion target

AI must not generate the script shown to the user.

Step4 combines:

```ts
script = finalScriptScenes[sceneId].body
shootingGuide = aiGuideBySceneId[sceneId]
```

## Custom Slot Behavior

AI slots and custom slots are both rendered as visible text pills.

When a user selects visible text that includes an already replaced slot value, the selected visible text becomes a new custom slot source. Example:

- AI slot source: `[핵심미션]`
- User value: `AI로 주식하기`
- User selects: `오늘도 AI로 주식하기`
- New custom slot source: `오늘도 AI로 주식하기`

This avoids overlapping slot state because new custom slots are based on the current visible script, not the original hidden token.

## Payload Shape

Frontend should send a compact final script surface:

```json
{
  "referenceTemplatePayload": {
    "displayFramework": [
      {
        "blockId": "reference_scene_1",
        "title": "hook",
        "body": "사용자 편집 완료 스크립트",
        "transition": {}
      }
    ],
    "slots": [],
    "slotValues": {},
    "customSlots": [],
    "editOperations": []
  }
}
```

`generationContext` may be sent for guide context only, but frontend UI must not use it for script display.

## Rendering Rule

Step4, PDF, and shotlist script cells must use final script scenes from the request payload or an exact server echo of that payload.

They must not use:

- `script_markdown` script sections
- `narration_track`
- `subtitle_track`
- AI generated scene narration
- original benchmark analysis script fields

## Migration Plan

1. Create a final script scene builder from the step3 draft.
2. Use final script scenes for step4 scene script display.
3. Use final script scenes for PDF and shotlist script columns.
4. Keep AI-generated guide fields separate.
5. Stop trying to sanitize every generated script artifact for UI display.
6. Optionally add `editOperations` to generation payload for server validation and audit.

## Validation

- Deleting a phrase in step3 removes it from step4 script display.
- Deleting a phrase in step3 removes it from PDF script display.
- AI guide fields still generate normally.
- User custom slot additions can include already substituted slot text.
- Existing reference template projects still render using fallback script extraction when final script scenes are unavailable.
