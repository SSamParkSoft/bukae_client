# 크레딧 부족 모달 설계

## 목표

AI 분석 또는 촬영가이드 생성에서 크레딧이 부족할 때 동일한 중앙 처리 정책과 동일한 모달을 사용한다. 오류 판별, 문구, 디자인, 이동 정책을 한 파일에 모아 이후 디버깅과 변경 지점을 단일화한다.

## 범위

- 대상 1: `AnalysisHandoffStart`의 크레딧 사전 확인 실패
- 대상 2: `ShootingGuidePageClient`에 전달되는 촬영가이드 생성 시작·조회 오류
- 판별: 정규화된 `ResolvedAppError.kind === 'insufficient_credit'`
- 기존 `402`, `U003`, `INSUFFICIENT_CREDIT` 판별 로직은 유지한다.
- 인증, 네트워크, 서버, 프로젝트 상태 등 다른 오류 화면과 재시도 동작은 변경하지 않는다.
- Backend API, 크레딧 계산, 결제 로직은 변경하지 않는다.

## 사용자 경험

크레딧 부족이 확인되면 현재 작업 화면 위에 dimmed backdrop과 중앙 모달을 표시한다. AI 분석과 촬영가이드에서 문구, 배치, 버튼, 닫기 동작은 완전히 같다.

- 제목: `크레딧이 부족해요`
- 설명: 작업을 계속하려면 크레딧이 필요하다는 짧은 안내
- 주 버튼: `크레딧 구매하기` → `/pricing`
- 보조 버튼: `처음으로` → 홈 라우트 `/`
- 닫기 버튼, backdrop 클릭, `Escape` → 홈 라우트 `/`
- `다시 시도` 버튼은 표시하지 않는다.

모달은 `role="dialog"`, `aria-modal="true"`, 제목 연결, 최초 포커스, 포커스 트랩, 배경 스크롤 잠금을 제공한다. 기존 `useDialogFocus` 동작을 재사용한다.

## 중앙 처리 구조

공용 `components/errors/InsufficientCreditErrorGate.tsx`가 아래 책임을 모두 가진다.

- `ResolvedAppError.kind === 'insufficient_credit'` 판별
- 크레딧 부족 모달의 문구와 디자인
- `/pricing` 구매 CTA와 홈 `/` 닫기 정책
- 닫기 버튼, backdrop, `Escape`, 포커스 처리
- 크레딧 부족이 아닐 때 호출부가 전달한 기존 오류 화면을 그대로 렌더링

공용 컴포넌트 인터페이스는 `InsufficientCreditErrorGate({ error, children })`로 고정한다. 분석과 촬영가이드 호출부는 오류 종류를 직접 비교하지 않고, 정규화된 오류와 기존 `PageErrorState`를 `children`으로 전달한다. 따라서 크레딧 부족 판별과 표시 정책은 호출부에 중복되지 않는다.

`AnalysisHandoffStart`와 `ShootingGuidePageClient`는 기존처럼 오류를 `ResolvedAppError`로 받는다. 각 화면의 일반 오류 action, 운영 오류 보고, 로딩 및 성공 흐름은 그대로 둔다. 모든 오류를 등록하는 범용 레지스트리나 새 Dialog 프레임워크는 만들지 않는다.

## 데이터 및 안전성

분석 크레딧 사전 확인은 프로젝트 생성과 분석 제출보다 먼저 실행된다. 부족 모달이 표시된 경우 프로젝트 생성과 분석 제출은 발생하지 않는다. 촬영가이드 생성 API가 `402`를 반환하면 생성 시작 오류가 동일한 정규화 경로를 거쳐 공용 게이트로 전달된다. 기존 운영 오류 보고와 크레딧 요약 무효화는 유지한다.

## 검증

- 공용 게이트가 `insufficient_credit`만 전용 dialog로 변환한다.
- 공용 게이트가 다른 오류에서는 전달받은 기존 오류 화면을 그대로 렌더링한다.
- AI 분석 크레딧 부족 시 동일한 dialog가 표시된다.
- 촬영가이드 생성 크레딧 부족 시 동일한 dialog가 표시된다.
- `크레딧 구매하기`가 `/pricing`으로 연결된다.
- `처음으로`가 홈 라우트 `/`로 연결된다.
- 닫기, backdrop, `Escape`가 홈 라우트 `/`로 이동한다.
- 크레딧 부족 상태에서 `다시 시도`가 없다.
- 분석과 촬영가이드의 일반 오류에서는 기존 action이 유지된다.
- mock E2E는 Analyze `3302`, mock API `4410`만 사용하며 `3002`를 건드리지 않는다.
- lint, typecheck, 관련 Vitest, Webpack 프로덕션 빌드를 통과한다.
