# Projects Sticky Footer Layout Design

## Goal

`/projects`의 푸터를 콘텐츠가 짧을 때는 화면 하단에 두고, 콘텐츠가 길 때는 문서 흐름상 콘텐츠 뒤에 두어 스크롤해야 보이게 한다.

## Scope

- 수정 대상은 `/projects` 페이지뿐이다.
- 로딩, 빈 목록, 오류, 프로젝트 목록 상태에 같은 레이아웃 규칙을 적용한다.
- `/home`, 로그인, 모바일 프리뷰 등 다른 `HomeFooter` 사용 화면은 변경하지 않는다.
- Supabase Storage 버킷 정리는 별도 후속 작업으로 둔다.

## Layout

`AppShell`의 스크롤 가능한 `<main>` 안에서 `/projects` 최상위 컨테이너를 세로 flex 컨테이너로 만든다.

- 페이지 최상위: `min-h-full flex flex-col`
- 제목과 프로젝트 목록을 담는 콘텐츠 영역: `flex-1`
- `HomeFooter`: 콘텐츠 영역 다음의 일반 문서 흐름 유지

`position: fixed`, `position: sticky`, 뷰포트 기준 좌표 계산은 사용하지 않는다.

## Expected Behavior

- 콘텐츠가 뷰포트보다 짧으면 콘텐츠 영역이 남은 높이를 채워 푸터가 화면 하단에 놓인다.
- 콘텐츠가 뷰포트보다 길면 페이지 전체 높이가 늘어나고 푸터는 목록 뒤에 놓인다.
- 로딩 오버레이는 기존 콘텐츠 영역 내부에서만 표시되며 푸터 위치를 끌어올리지 않는다.
- 스크롤 중 푸터가 뷰포트에 고정되거나 따라오지 않는다.

## Implementation Boundary

기존 `HomeFooter` 컴포넌트와 `AppShell`은 수정하지 않는다. `/projects` 페이지의 클래스만 최소 변경한다. 새 레이아웃 컴포넌트나 의존성은 추가하지 않는다.

## Verification

- 로딩 상태에서 푸터가 화면 하단에 위치한다.
- 빈 프로젝트 상태에서 푸터가 화면 하단에 위치한다.
- 목록이 화면보다 길면 푸터가 첫 화면에 보이지 않고 목록 뒤에서만 보인다.
- 스크롤해도 푸터가 뷰포트에 고정되지 않는다.
- mock E2E는 Analyze `3302`, mock API `4410`만 사용하고 `3002`를 사용하지 않는다.
- 관련 테스트, typecheck, lint, Webpack production build를 통과한다.
