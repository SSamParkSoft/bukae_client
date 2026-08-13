# Home Platform Cards Design

## Goal

Make the home-page supported-platform area large enough to read as a useful, clickable platform selection area instead of secondary metadata.

## Layout

- Replace the current inline platform links with a `SUPPORTED PLATFORMS` label and three equal platform cards.
- Desktop cards appear in one row: YouTube Shorts, Instagram Reels, TikTok Shorts.
- Each card includes its existing platform icon, label, 44–48px tap target, translucent background, and subtle white border.
- Hover brightens the card border and text; links continue opening the existing official platform URLs in a new tab.
- On mobile, cards stack vertically at full available width.
- Keep `POWERED BY` below the card group and right aligned on desktop; center it on mobile.

## Scope

- Modify only `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.tsx`.
- Reuse existing platform icons; add no dependency, backend call, or new navigation behavior.
