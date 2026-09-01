# 홈 공통분석 모달 프로젝트 갤러리 설계

## 목표

홈의 공통분석 모달에서 `/projects`와 같은 정적 갤러리 선택 경험을 제공한다. 기본분석 UI·스키마·프롬프트는 변경하지 않는다.

## 데이터와 필터

- `/projects`의 `getHistory`, `useInfiniteQuery` pagination, `mapHistoryPage`, platform/category/sort filter, `gallerySelection` 로직을 재사용한다.
- 후보는 `COMPLETED` 상태의 `REFERENCE` 기록으로 고정한다.
- 플랫폼, 카테고리, 최신순/오래된순 filter는 유지한다.
- 타입/상태 filter와 별도 선택 진입 버튼은 제공하지 않는다.

## 카드와 선택

- 카드는 영상 재생 또는 iframe 없이 정적 9:16 thumbnail을 표시한다.
- 카드 전체 클릭으로 2~5개를 선택 또는 해제한다. 카드별 선택 버튼과 checkbox는 없다.
- 선택 상태는 border와 check icon으로만 표시한다.
- grid는 `grid-cols-2 md:grid-cols-3 xl:grid-cols-4`를 사용한다.
- `thumbnailUrl`이 없거나 이미지 로드에 실패하면 neutral 9:16 placeholder에 플랫폼명과 `미리보기 없음`을 표시한다.

## 제외 범위

- 삭제, 이름 변경, undo, 재생/iframe은 모달에 포함하지 않는다.
- 기본분석 UI·스키마·프롬프트는 변경하지 않는다.

## 생성과 접근성

- 하단 `공통 분석 시작하기` CTA와 기존 2~5개 eligibility를 유지한다.
- Common 생성 payload는 선택된 History Reference의 `itemId`를 `{ itemType: 'REFERENCE', itemId }`로 유지한다.
- 기존 모달 focus trap, Escape/backdrop close, trigger focus return, submitting 중 close 방지 패턴을 유지한다.

## 검증 경계

- 데이터 loading, platform/category/sort filter, 다음 페이지 loading, empty/error 상태를 검증한다.
- COMPLETED REFERENCE 고정, 카드 전체 선택/해제, 2~5개 제한, 선택 border/check 상태를 검증한다.
- thumbnail URL 표시 및 누락/로드 실패 placeholder를 검증한다.
- itemId 기반 create payload, create failure 유지, 성공 결과 라우트, focus 접근성을 검증한다.
