# Home Hero Mobile Responsive Design

## Goal

Keep the animated BUKAE home hero and header usable on narrow mobile screens without changing its desktop composition or backend behavior.

## Header

- At widths below `640px`, reduce header horizontal padding from `px-18` to `px-5`.
- Scale the existing header logo down while preserving its aspect ratio.
- Keep the open-chat and feedback icon buttons visible.
- Reduce the logged-out login link horizontal padding so it remains on one row with the logo and icon buttons.

## Hero

- At widths below `640px`, reduce the hero wordmark font-size to `clamp(30px, 10vw, 44px)`.
- Scale the fixed favicon symbol with the same mobile visual hierarchy.
- Reduce the symbol-to-wordmark gap from the desktop `0.96em` to a responsive value that stays readable but keeps `bUnderstandkae` on one line.
- Keep the existing sequence, active-letter highlighting, timing, and animation behavior unchanged.
- Do not add line wrapping, a mobile-specific word sequence, a new dependency, or backend/AI-server behavior.

## Validation

- At a `375px` viewport, header controls remain on one row without horizontal overflow.
- At a `375px` viewport, all hero stages including `bUnderstandkae` remain on one line without horizontal overflow.
- Existing `AnalyzeHomeHeroCopy` unit tests and TypeScript typecheck pass.
