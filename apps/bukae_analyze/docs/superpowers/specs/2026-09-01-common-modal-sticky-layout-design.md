# 홈 공통분석 모달 고정 레이아웃 설계

## 목표

홈 공통분석 모달에서 헤더, 필터, 생성 footer는 제자리에 유지하고, 완료된 레퍼런스 카드 갤러리와 기존 다음 페이지 sentinel만 스크롤한다. 기존 데이터·선택·생성 계약과 반응형 카드 열 수는 변경하지 않는다.

## 레이아웃 경계

- dialog은 `overflow-hidden`을 가진 flex column이다. viewport 기준의 현행 최대 높이는 유지한다.
- dialog header는 고정 sibling이며 `공통 분석 시작` 제목, 안내 설명, 닫기 버튼을 포함한다.
- `CommonAnalysisHistoryGallery`는 필터 상태와 UI의 소유자이다. root는 `min-h-0 flex-1 flex flex-col` 구조를 사용한다.
- gallery 최상단의 platform/category/sort controls는 gallery의 고정 영역으로 유지한다.
- 카드 grid와 기존 infinite-pagination sentinel만 `min-h-0 flex-1 overflow-y-auto` 영역에 둔다. grid는 계속 `grid-cols-2 md:grid-cols-3 xl:grid-cols-4`다.
- footer는 dialog의 고정 `shrink-0` sibling이다. `bg-black/20`의 미세한 배경 위에 기존 `공통 분석 시작하기` CTA를 그대로 둔다.

## 보존 계약

- COMPLETED REFERENCE 후보 제한, platform/category/sort filter, selection 2~5개 eligibility, itemId 기반 Common create payload를 유지한다.
- 카드 전체 선택, lazy iframe preview, 카드의 pointer/focus 차단 정책, grid 및 작은 화면 열 수를 유지한다.
- loading, empty, query error, create error, infinite loading/sentinel 동작을 유지한다.
- dialog accessible name/description, focus trap, Escape/backdrop close, trigger focus return, submitting 중 close 방지를 유지한다.

## 제외 범위

- API, DTO, schema, backend 및 Basic 분석 UI 변경은 없다.
- 필터 종류·선택 규칙·카드 디자인·CTA 문구/동작은 바꾸지 않는다.
- 새 모달, 새 상태 관리, 새 의존성, 별도 구현 계획은 추가하지 않는다.

## 검증 경계

- header·필터·footer가 스크롤 영역 밖에 남고, 카드 grid와 sentinel만 스크롤 컨테이너에 속하는지 검증한다.
- filter 변경, 카드 선택/해제, 2~5개 CTA eligibility, next-page fetch, loading/empty/error/create failure의 기존 동작을 회귀 검증한다.
- `aria-labelledby`/`aria-describedby`, 닫기 버튼 focus, CTA의 disabled 상태와 반응형 grid class를 유지하는지 검증한다.

## Self-review

- Placeholder 없음: 고정 footer 배경은 `bg-black/20`으로 확정했다.
- 모순 없음: dialog 전체 스크롤을 제거하고, gallery 내부 카드 영역만 스크롤하므로 고정 header/filter/footer 요구와 일치한다.
- 범위 명확: layout container와 관련 회귀 테스트만 향후 구현 대상이며, 데이터·API·Basic 분석은 제외한다.
- 미결 사항 없음: 현재 최대 dialog 높이와 반응형 열 수를 유지한다.
