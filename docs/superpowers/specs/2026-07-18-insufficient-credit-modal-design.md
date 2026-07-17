# 크레딧 부족 현재 화면 오버레이 설계

## 목표

AI 분석 또는 촬영가이드 생성에서 크레딧이 부족하면 목적지 오류 화면으로 이동하지 않고, 사용자가 작업하던 현재 서비스 화면 위에 동일한 구매 안내 모달을 표시한다. 오류 판별과 모달 UI는 한 공용 컴포넌트에 유지한다.

## 확정 사용자 경험

- AI 분석: 홈 `/`에서 크레딧 사전 확인을 완료하고, 부족하면 홈 화면 위에 모달을 표시한다. 충분할 때만 분석 handoff를 만들고 `/analysis`로 이동한다.
- 촬영가이드: PT1·후속 챗봇·AI 기획 화면에서 생성 시작을 완료하고, 부족하면 현재 기획 화면 위에 모달을 표시한다. 성공해 `generationRequestId`를 확보한 뒤에만 `/shooting-guide`로 이동한다.
- 제목: `크레딧이 부족해요`
- 주 버튼: `크레딧 구매하기` → `/pricing`
- 보조 버튼: `처음으로` → 홈 `/`
- 닫기 버튼, backdrop 클릭, `Escape` → 모달만 닫고 현재 화면 유지
- `다시 시도` 버튼은 크레딧 부족 모달에 표시하지 않는다.

## 중앙 처리 구조

`components/errors/InsufficientCreditErrorGate.tsx`는 아래 책임을 단독 소유한다.

- `ResolvedAppError.kind === 'insufficient_credit'` 판별
- 크레딧 부족 문구와 모달 UI
- `/pricing` 및 홈 `/` CTA
- 닫기, backdrop, `Escape`, 포커스 트랩, 배경 스크롤 잠금
- 크레딧 부족이면 기존 화면을 유지한 채 fixed overlay 추가
- 다른 오류이면 호출부가 전달한 기존 화면을 그대로 표시

호출부는 `error.kind`를 비교하지 않는다. `ResolvedAppError`와 현재 화면, 일반 오류 fallback, dismiss callback만 공용 게이트에 전달한다. 범용 오류 레지스트리나 새 Dialog 프레임워크는 만들지 않는다.

## AI 분석 흐름

`useBenchmarkUrlSubmission`이 `getAnalysisCreditPreflight()`를 handoff 생성과 라우팅보다 먼저 호출한다.

1. 홈에서 URL 제출
2. 크레딧 사전 확인
3. 부족: 정규화된 오류를 홈 컴포넌트에 반환하고 라우팅 중단
4. 충분: handoff 생성 후 `/analysis` 이동

`AnalysisHandoffStart`의 기존 사전 확인은 새로고침, 직접 URL 접근, 확인 이후 잔액 경쟁 상황을 막는 안전망으로 유지한다.

## 촬영가이드 흐름

`useAiPlanningStepAdvance`는 store의 `briefVersionId`를 사용해 기존 생성 시작 명령을 라우팅 전에 실행한다. 생성 성공 시 저장된 `generationRequestId`를 포함해 `/shooting-guide`로 이동한다. `402`면 `advanceError`에 정규화된 오류를 저장하고 현재 화면을 유지한다.

후속 챗봇에서 자동으로 최종 기획과 생성을 시작하는 흐름도 문자열 오류만 저장하지 않고 정규화된 `ResolvedAppError`를 함께 보존한다. 크레딧 부족일 때 `AiPlanningFlow`는 현재 챗봇 화면을 유지한 채 같은 공용 게이트를 렌더한다.

`ShootingGuidePageClient`의 기존 생성 bootstrap 오류 처리는 직접 접근과 경쟁 상황의 안전망으로 유지한다.

## 데이터 및 안전성

- 크레딧 부족이면 분석 프로젝트 생성, 분석 제출, 촬영가이드 라우팅이 발생하지 않는다.
- 촬영가이드 생성 성공 뒤 라우팅하므로 중복 생성 방지를 위해 기존 generation request 저장·재사용 계약을 유지한다.
- 기존 `402`, `U003`, `INSUFFICIENT_CREDIT` 정규화, 운영 오류 보고, 크레딧 요약 무효화는 유지한다.
- Backend API, 크레딧 계산, 결제 로직은 변경하지 않는다.

## 검증

- 홈 크레딧 부족: URL과 홈 화면이 남고 모달만 위에 표시되며 `/analysis`로 이동하지 않는다.
- 홈 크레딧 충분: 기존 분석 진입이 유지된다.
- PT1/AI 기획 크레딧 부족: 현재 기획 화면이 남고 `/shooting-guide`로 이동하지 않는다.
- 후속 챗봇 자동 생성 크레딧 부족: 챗봇 화면이 남고 동일 모달이 표시된다.
- 생성 성공: `generationRequestId`를 포함해 촬영가이드로 이동한다.
- X, backdrop, `Escape`: 현재 화면 유지. `처음으로`: `/`. `크레딧 구매하기`: `/pricing`.
- 일반 오류 action은 유지한다.
- mock E2E는 Analyze `3302`, mock API `4410`만 사용하고 `3002`를 건드리지 않는다.
- 관련 Vitest, typecheck, touched ESLint, Webpack 프로덕션 빌드를 통과한다.
