# 마이페이지 정리 및 Pro 가격 페이지 디자인

## 목표

마이페이지에서 계정 상태를 빠르게 확인할 수 있도록 보유 크레딧, 현재 플랜, 프로젝트 히스토리만 남긴다. 상품 선택과 구독 진입은 별도 `/pricing` 페이지로 분리하고, Beta 사용자의 `Pro 구독하기` CTA가 해당 페이지로 이동하도록 한다.

## 확정된 사용자 경험

### 마이페이지

- 기존 페이지 제목과 계정 영역을 유지한다.
- `CreditBalanceCard`에는 현재 보유 크레딧과 기존 잔액 breakdown을 표시한다.
- `SubscriptionCard`에는 현재 플랜과 상태를 표시한다.
- Beta 상태의 `Pro 구독하기` 버튼은 `/pricing`으로 이동한다.
- 활성/해지 예약/기타 제한 상태에서는 기존 상태 안내와 disabled 동작을 유지한다.
- 상품 카드(`ProductCards`)와 충전 카드(`TopUpCard`)는 마이페이지에서 제거한다.
- 프로젝트 히스토리와 기존 페이지네이션/API 흐름은 변경하지 않는다.

### 가격 페이지

- 경로: `/pricing`
- 기존 workflow 사이드바가 없는 독립 route로 구성한다.
- 이미지 레퍼런스처럼 밝은 배경, 중앙 가격 카드 레이아웃, 파란색 Pro 강조 테두리를 사용한다.
- 화면에는 Beta 카드와 Pro 카드 두 개를 나란히 표시한다.

#### Beta 카드

- 플랜명: `Beta`
- 가격: `0원 / 월`
- 크레딧: `3,000 크레딧`
- 현재 Beta 사용자는 `이용 중` disabled 버튼을 본다.
- 기존 계정/크레딧 API의 현재 상태를 재사용하고 별도의 정적 계정 상태를 만들지 않는다.

#### Pro 카드

- 기간 토글은 `반년 구독 (50% 할인)`과 `매월` 두 선택지다.
- 기본 선택은 반년 구독이다.
- 반년 선택 시 `6,900원 / 월`과 하단 `6개월 41,400원`을 표시한다.
- 매월 선택 시 `13,800원 / 월`을 표시한다.
- 가격과 총액은 기존 credit account 상품 카탈로그에서 읽고, 화면은 월 환산액과 총 결제액을 분리해 표시한다.
- 현재 `BILLING_PURCHASE_ENABLED=false`이므로 CTA는 disabled 상태와 `결제 준비 중` 안내를 표시한다. 결제 어댑터가 활성화되면 동일 CTA를 결제 진입점으로 연결한다.

## 라우팅 및 레이아웃

- `/pricing`은 `app/pricing/page.tsx`에 둔다.
- 공통 root provider/query context는 유지한다.
- AppShell과 workflow 사이드바는 사용하지 않는다.
- root의 CinematicBackground가 가격 페이지를 덮지 않도록 route-level wrapper가 불투명한 밝은 배경과 전체 최소 높이를 가진다.
- 인증 사용자가 마이페이지에서 진입하는 흐름을 우선 지원한다. 비로그인 직접 접근은 기존 로그인/인증 가드 규칙을 재사용한다.

## 데이터 흐름

1. 마이페이지의 `useCreditAccount`가 기존 `/api/v1/user/credit/account` 응답을 조회한다.
2. `createCreditAccountViewModel`의 `products`, `subscriptionAction`, `balance`를 마이페이지와 가격 페이지가 재사용한다.
3. 기간 토글은 가격 페이지 로컬 UI 상태만 변경하며 서버 상태를 변경하지 않는다.
4. 결제 기능이 비활성화된 동안에는 실제 결제 mutation/API를 호출하지 않는다.

## 컴포넌트 경계

- `CreditAccountSection`: 보유 크레딧 카드와 현재 플랜 카드만 조합한다.
- `SubscriptionCard`: Beta CTA를 `/pricing` 링크로 제공한다.
- 신규 pricing UI: Beta 카드, Pro 카드, 기간 토글을 별도 조합 컴포넌트로 둔다.
- 기존 product view-model과 mapper는 가격 원천으로 재사용하며 임의의 새 가격 상수를 만들지 않는다.

## 오류 및 상태 처리

- 계정 조회 중에는 기존 credit account loading UI를 재사용한다.
- 계정 조회 오류는 기존 에러 경계를 사용한다.
- 가격 카탈로그가 없거나 잘못된 경우 결제 CTA를 disabled하고 가격을 확정할 수 없다는 안내를 표시한다.
- 결제 비활성화는 숨김이 아니라 disabled 상태로 노출한다.
- toggle은 키보드 접근 가능한 tab/radio semantics를 사용한다.

## 테스트 및 검증

- `CreditAccountSection` 테스트를 크레딧/현재 플랜/히스토리 구성 기준으로 갱신한다.
- `SubscriptionCard` Beta CTA가 `/pricing`으로 이동하는지 테스트한다.
- 신규 pricing 컴포넌트에 반년 기본 선택, 월간 전환, 6개월 총액 표시, 결제 disabled 상태 테스트를 추가한다.
- 기존 view-model/product mapper 테스트는 유지한다.
- `npm run test`에서 관련 테스트를 먼저 실행한다.
- `npm run typecheck`와 저장소의 Webpack 기반 production build를 실행한다.
- 인증 상태에서 `/my-page`와 `/pricing`을 브라우저로 열어 카드 배치, 토글, disabled CTA, 히스토리 로딩을 smoke 검증한다.

## 범위 제외

- 결제사 연동, 결제 mutation, 환불 처리, 구독 상태 변경 API 구현
- 백엔드 가격 정책 변경
- 프로젝트 히스토리 API/페이지네이션 변경
- OPS 앱 UI 변경
