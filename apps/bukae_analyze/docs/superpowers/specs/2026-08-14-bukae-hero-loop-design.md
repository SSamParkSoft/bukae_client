# BUKAE Hero Loop Design

## Goal

Replace the home hero copy with a looping brand sequence that expresses BUKAE's reference-analysis workflow.

## Sequence

`BUKAE` → `BrowseUKAE` → `BUnderstandKAE` → `BUKnowledgeAE` → `BUKApplyE` → `BUKAExplain` → `BUKAE`

At each stage, only the matching BUKAE letter expands in place into its word. The letters after it move horizontally as the word grows.

| Letter | Word | Supporting copy |
| --- | --- | --- |
| B | Browse | 레퍼런스를 발견하는 첫 단계 |
| U | Understand | 레퍼런스의 흐름과 의도를 이해하는 단계 |
| K | Knowledge | 비교 분석으로 제작 인사이트를 쌓는 단계 |
| A | Apply | 내 영상에 바로 적용하는 단계 |
| E | Explain | 제작 방식을 분석 리포트로 설명하는 단계 |

## Motion

- Start with static `BUKAE`.
- Expand each target letter over 1.5 seconds.
- Hold the expanded word for 1 second.
- After `Explain`, collapse to `BUKAE`, pause briefly, and repeat forever.
- Use Framer Motion's layout animation because it is installed and should animate the following letters shifting naturally.
- Respect reduced motion: show static `BUKAE` and the supporting workflow copy without animation.

## Scope

- Modify only the home hero component and its focused test coverage.
- Keep the existing benchmark submission CTA and footer.
- No backend or AI-server change.
