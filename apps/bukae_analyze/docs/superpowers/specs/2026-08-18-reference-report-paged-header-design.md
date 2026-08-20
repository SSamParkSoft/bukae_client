# 레퍼런스 리포트 페이지 헤더 설계

## 목표

PDF 리포트를 고정된 섹션 페이지 구조로 만들고, 모든 물리 페이지에 프로젝트 식별 헤더를 반복한다.

## 공통 헤더

- `@react-pdf/renderer`의 `Image`를 로고 1개에 한해서 사용한다. 기존 텍스트 전용 규칙의 유일한 예외다.
- 좌측에는 `public/logo.svg`를 렌더링한다. 이 로고는 흰색이므로 헤더 전체를 진한 브랜드 배경으로 둔다.
- 우측에는 제목, 메모, URL을 세로로 렌더링한다. 제목은 강조하고 메모·URL은 작은 보조 텍스트로 둔다.
- `fixed`를 사용해 스크립트가 다음 물리 페이지로 넘쳐도 헤더를 반복한다.
- 헤더 영역과 본문 상단 여백을 분리해 본문이 헤더와 겹치지 않게 한다.

## 페이지 구조

1. 첫 번째 PDF 페이지: 분석 요약, 영상 스타일
2. 두 번째 PDF 페이지: 영상 프레임워크
3. 세 번째 PDF 페이지부터: 전체 스크립트

모든 섹션 데이터는 존재한다. 페이지를 생략하거나 앞당기지 않는다.

## 레이아웃

- 첫 페이지의 분석 요약은 기존 민트 대표 카드를 유지하고, 그 아래에 영상 스타일 2열 속성 카드를 둔다.
- 두 번째 페이지는 영상 프레임워크 단계 흐름만 둔다.
- 세 번째 페이지는 전체 스크립트 시간축 행만 둔다. 내용이 길면 자동 page wrap으로 뒤 페이지를 만들며, 고정 헤더가 반복된다.
- 각 명시적 `Page`에는 `ReportHeader`와 해당 섹션 컴포넌트만 둔다.

## 범위와 제약

- `features/referenceIntelligence/ui/ReferenceReportDocument.tsx`와 PDF renderer 테스트만 변경한다.
- `public/logo.svg`는 기존 자산을 그대로 재사용한다. 새 자산·외부 URL·네트워크 요청은 추가하지 않는다.
- 데이터 mapping, API, 웹 UI, 생성·다운로드 흐름은 변경하지 않는다.
- NanumGothic 텍스트 렌더링을 유지한다.

## 검증

- renderer 테스트가 로고 `Image`와 각 섹션 페이지의 문서 생성을 확인한다.
- 긴 transcript fixture로 반복 헤더를 가진 wrapped page 렌더가 실패하지 않음을 확인한다.
- TypeScript typecheck가 통과한다.
- 실제 다운로드 PDF에서 1·2·3페이지와 스크립트 overflow 페이지의 헤더·본문 간격을 육안 확인한다.

## Self-review

- Placeholder scan: PASS
- Contradiction scan: PASS — 로고 이미지만 텍스트 전용 규칙의 명시적 예외이며 다른 미디어는 추가하지 않는다.
- Scope scan: PASS — PDF 문서와 renderer 회귀만 변경한다.
