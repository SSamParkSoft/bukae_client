# Repository Guidelines

## 앱 범위와 구조
이 문서는 `apps/bukae_analyze` 전용 가이드입니다. 공통 워크스페이스 규칙은 루트 `AGENTS.md`를 함께 따르세요.

이 앱은 Next.js 16 App Router 기반 분석 플로우입니다. 주요 구조는 다음과 같습니다.

- `app/`: 라우트와 페이지 조합 레이어. `(shell)/` 아래에 `ai-planning`, `analysis`, `planning-setup`, `shooting-guide` 흐름이 있습니다.
- `app/_components`, `components/`: 페이지 전용 UI와 공용 레이아웃 UI
- `features/`: 도메인별 상태와 ViewModel 로직. `form/`, `viewmodel/`, `state/`로 역할을 나눕니다.
- `lib/types/api`, `lib/types/domain`: DTO와 앱 표준 도메인 타입 분리
- `lib/services`, `lib/services/mappers`: API 호출, Zod 검증, DTO→Domain 변환
- `store/`: Zustand 기반 전역 상태

## 실행 및 검증 명령어
- 루트에서 `pnpm dev:analyze`: 분석 앱 개발 서버 실행 (`3002`)
- 앱 폴더에서 `pnpm dev`: 동일하게 실행
- `pnpm lint --filter bukae_analyze` 또는 루트 `pnpm lint`: ESLint 검사
- `pnpm typecheck --filter bukae_analyze` 또는 루트 `pnpm typecheck`: 타입 검사
- 루트에서 `pnpm build:analyze`: 프로덕션 빌드 확인

Next.js 16.3 기준 개발 서버와 빌드는 기본 Turbopack을 사용합니다. 일반 개발·빌드, E2E, Vercel 배포 명령에 `--webpack`을 강제하지 마세요. 사용자가 특정 문제 조사용으로 요청한 경우에만 Webpack을 사용합니다.

기능 변경 시 기본 검증은 관련 unit test, `lint`, `typecheck`, `pnpm build:analyze` 순서로 진행하고, 순수 mapper·ViewModel·상태 로직은 기존 Vitest 패턴으로 회귀 테스트를 추가하세요. E2E가 필요한 경우 기본 경로는 headless CI 실행입니다.

```sh
CI=true pnpm build:e2e
CI=true pnpm e2e:ci
```

관련 변경의 전체 E2E는 최종 검증 시점에 한 번만 실행하세요. 화면이 뜨는 headed E2E는 시각·상호작용 상태를 직접 관찰해야 하거나 headless 실패를 재현해야 하거나 사용자가 명시적으로 요청한 경우에만 최소 범위로 실행하세요.

Mock E2E는 Analyze `3302`와 mock API `4410`만 사용하며 `3002`에는 bind, reuse, kill을 하지 않습니다. E2E cleanup은 해당 포트에서 직접 캡처한 owned PID만 종료하고, 전역 `next-server`/`mock-api` 프로세스 검색 후 kill하지 않습니다. 시작 전 `git status`를 기록하고 검증 후 `.next-e2e`와 Next가 자동 추가한 `tsconfig.json` entries를 제거해 시작 상태로 복원하세요.

React 컴포넌트를 `createElement`로 테스트하면서 `children`이 필수 prop이면 prop 타입을 optional로 완화하거나 `react/no-children-prop` suppression을 추가하지 마세요. `ComponentProps<typeof Component>` 기반 typed helper로 완전한 props를 구성하세요.

수정 파일과 계약 경계가 이미 확인된 UI 회귀 작업은 다시 광범위 탐색하거나 서브에이전트 조사를 시작하지 마세요. 공용 컴포넌트, 출발 화면 상태, 라우팅처럼 독립 검증 가능한 최소 세로 슬라이스로 나누고 각 슬라이스는 focused TDD와 커밋 하나로 끝내세요. 전체 Turbopack build와 mock E2E는 모든 슬라이스가 끝난 뒤 한 번만 실행하며, 의존 파일이 다시 바뀌지 않은 통과 항목은 반복 실행하지 마세요.

## 레이어 규칙
데이터 흐름은 `lib/services` → `lib/types/domain` → `features` → `app/components` 순서만 허용합니다. UI에서 DTO를 직접 import하지 말고, `lib/services/mappers`에서만 DTO를 다루세요. `viewmodel` 훅은 변환만 담당하고 fetch나 자체 상태를 가지면 안 됩니다. 입력 상태는 `form`, 독립 상태 머신은 `state` 훅으로 분리합니다.

## 구현 규칙
기존 코드 스타일을 유지하세요: 2칸 들여쓰기, 작은따옴표, 세미콜론 미사용, `@/*` 경로 별칭 사용. 컴포넌트는 `PascalCase`, 훅과 스토어는 `useXxx...` 패턴을 사용합니다. 새 화면을 추가할 때는 먼저 도메인 타입과 mapper를 정의한 뒤, ViewModel 훅과 UI를 연결하세요.

## SSR / Next 구조 원칙
- `page.tsx`, `layout.tsx`는 기본적으로 서버 컴포넌트로 유지합니다. 클라이언트 컴포넌트는 입력, 클릭, 탭, 드롭다운, 브라우저 API가 필요한 작은 섬에만 둡니다.
- 서버 페이지는 최소 하나 이상의 서버 책임을 가져야 합니다. 예: `searchParams/params` 해석, `redirect`, 쿠키/세션 확인, 초기 데이터 fetch, 서버 프레임 조합.
- `analysis`, `planning-setup`, `ai-planning`처럼 보호된 플로우는 `(shell)` 서버 레이아웃에서 세션을 확인합니다. 새 보호 페이지를 추가할 때도 클라이언트 가드 대신 서버 `redirect('/login')`를 우선 사용하세요.
- 초기 렌더에 필요한 데이터는 서버에서 먼저 가져오고, 이후 갱신만 클라이언트 훅으로 넘깁니다. 현재 `analysis`는 이 패턴의 기준 구현입니다.
- 페이지 전체를 `loading.tsx`로 덮지 말고, `PageTitle` 아래 콘텐츠 영역처럼 필요한 부분에만 page-local `Suspense`나 조건부 로딩 UI를 둡니다.

## URL / 상태 배치 규칙
- `projectId`, `planning`처럼 새로고침/직접 진입/공유에 유지되어야 하는 값은 URL을 정본으로 둡니다.
- Zustand store는 UI 보조 상태나 과도기 호환용으로만 사용합니다. 인증, 프로젝트 식별자, 분석 결과 같은 정본 상태를 새로 store에 추가하지 마세요.
- readonly 변환 로직은 hook보다 순수 함수/mapper로 두고, `viewmodel` 훅은 조합과 포맷팅만 담당하게 유지합니다.

## API / 인증 구조 원칙
- DTO는 `lib/types/api`와 `lib/services/mappers`에서만 다룹니다. 컴포넌트와 `features`에서는 도메인 타입만 사용합니다.
- 브라우저와 서버 양쪽에서 써야 하는 API는 `lib/services/*WithFetcher` 패턴으로 추가합니다. 서버 전용 호출은 `lib/server/*`에서 fetcher를 주입해 재사용하세요.
- 서버에서 인증이 필요한 호출은 `lib/server/authSession.ts`의 세션 조회와 `lib/server/apiClient.ts` 기반으로 붙입니다. 새 서버 호출에서 클라이언트 store 토큰을 참조하지 마세요.
- OAuth 진입/콜백 로직은 현재 `/oauth/callback -> /api/auth/callback -> /oauth/finalize` 흐름을 사용합니다. 새 인증 로직을 추가할 때 이 서버 라우트 경계를 우선 활용하세요.
- 클라이언트 `useAuthStore.accessToken` 의존은 레거시 호환 경로입니다. 새 인증 기능은 cookie-first를 염두에 두고 설계하고, refresh/retry도 장기적으로는 서버/BFF로 이동할 수 있게 분리하세요.
- 인증 사용자별 React Query 데이터는 안정적인 사용자 식별자를 query key에 포함하고, 비로그인 상태에서는 `enabled`로 요청을 막으세요. 전역 QueryClient가 로그아웃 뒤에도 유지되므로 사용자 비종속 key로 계정·잔액 데이터를 캐시하면 안 됩니다.
- 크레딧 잔액 UI에서 `reserved`와 `refundHeld`를 사용 가능 잔액으로 합산하지 마세요. 단순 잔액·출처별 내역은 서버의 spendable `balance`와 bucket `available`만 표시하고, 보류 금액을 노출할 때는 별도 상태와 라벨을 사용하세요.
- mock 시나리오 E2E는 공통 CTA만 확인하지 말고 해당 fixture만의 금액·상태도 함께 검증해 잘못된 기본 시나리오 fallback이 테스트를 통과하지 못하게 하세요.

## 환경 변수와 PR
`next.config.ts`는 `NEXT_PUBLIC_API_BASE_URL`이 있을 때 `/api/v1/*`, `/oauth2/*`를 리라이트합니다. 환경 변수 의존성이 바뀌면 PR 본문에 반드시 적으세요. 커밋 제목은 최근 관례대로 `[analyze] fix: ...`, `[analyze] refactor: ...` 형식을 우선 사용하고, UI 변경이 있으면 스크린샷을 첨부하세요.

## Common public bundle
Common create/history 소비자는 `e2e/mock-api/src/fixtures/reference-common-public-v3/`의 public bundle만 사용합니다. Frontend는 Backend peer가 제공한 exact inventory, `manifest.json`, `SHA256SUMS`, `BUNDLE_DIGEST`를 byte-exactly 확인한 뒤에만 소비합니다. 불일치는 fail-stop하고 Peer resync를 요청하며, fallback·정규화·로컬 수정을 하지 않습니다.

신규 기획 생성·조회는 `/api/v1/reference-ideations`와 `reference-ideation-public-v1/` bundle을 사용합니다. 기존 Common bundle과 `history/common/{id}`는 과거 결과 조회용이며 새 생성에 사용하지 않습니다. 기획 입력은 선택 순서대로 정확히 2개의 `{sourceId, referenceAnalysisId}`를 보냅니다. 새 결과는 기존 `ReferenceCommonView`에 변환해 주입하지 않습니다. 기획 결과 UI는 별도 설계·승인 대상입니다.

## 작업 완료 응답 규칙
사용자가 "작업 마쳤다", "끝났다", "완료했다", "이제 마무리"처럼 작업을 끝낸다는 의미로 말하면, 응답 마지막에 반드시 수정된 부분들을 기준으로 어떤 테스트를 해봐야 하는지 물어보세요. 자동 검증 명령어만 나열하지 말고, 변경 영향 범위에 맞는 수동 확인 흐름도 함께 제안한 뒤 "이 테스트들까지 해보면 될까요?"처럼 명시적으로 확인 질문을 남기세요.
