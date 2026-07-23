# 사업자 정보 푸터 디자인

## 목표

Bukae의 공개 화면 하단에 사업자 정보를 신뢰성 있게 제공한다. 기존 이용약관·개인정보처리방침·저작권 표시는 유지하면서, Bukae의 어두운 glass 시각 언어를 따르는 카드형 푸터를 모든 기존 소비 화면에 적용한다.

## 확정 공개 정보

푸터에는 다음 정보를 표시한다.

| 항목 | 표시 값 |
| --- | --- |
| 상호 | 주식회사 콘텐트럭 |
| 대표자 | 박종인 |
| 사업자등록번호 | 614-87-03791 |
| 주소 | 경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동) |

대표전화는 표시하지 않는다. 심사에서 전화번호가 요구될 경우 별도 후속 변경으로 다룬다.

기존 콘텐츠도 그대로 유지한다.

- `© 2026 contentruck(콘텐트럭). All rights reserved.` 저작권 문구
- 기존 `이용약관` 링크와 URL
- 기존 `개인정보처리방침` 링크와 URL
- 두 법적 링크의 새 탭 열기와 `noopener noreferrer`

PG 결제 안내나 PG사 로고·고객센터 전화번호는 이번 푸터에 추가하지 않는다. 결제 상태·영수증·환불 정보는 기존 설정/결제 화면의 책임으로 남긴다.

## 적용 경계와 영향 화면

### 구현 파일

- Modify: `apps/bukae_analyze/app/_components/HomeFooter.tsx`
  - 공개 정보, 카드 구조, 기존 법적 링크와 저작권을 한 공용 컴포넌트에서 조합한다.
- Create: `apps/bukae_analyze/app/_components/HomeFooter.test.tsx`
  - 정보 누락·법적 링크 보존·전화번호 비노출·카드 구조를 검증한다.
- Modify: `apps/bukae_analyze/app/(shell)/page.tsx`
  - 홈 본문 영역에 최소 한 viewport 높이를 보장하는 layout class만 추가·조정한다.
- Modify: `apps/bukae_analyze/app/login/page.tsx`
  - 로그인 본문 영역에 최소 한 viewport 높이를 보장하는 layout class만 추가·조정한다.
- Modify: `apps/bukae_analyze/app/(shell)/projects/page.tsx`
  - 프로젝트 목록 본문 영역에 최소 한 viewport 높이를 보장하는 layout class만 추가·조정한다.

### 기존 소비자

다음 화면은 이미 `HomeFooter`를 렌더링하므로 페이지별 푸터 복제나 별도 사업자 정보 컴포넌트를 만들지 않는다.

- 홈: `apps/bukae_analyze/app/(shell)/page.tsx`
- 로그인: `apps/bukae_analyze/app/login/page.tsx`
- 내 프로젝트: `apps/bukae_analyze/app/(shell)/projects/page.tsx`
- 모바일 미리보기: `apps/bukae_analyze/app/mobile-preview/MobilePreviewLanding.tsx`

홈·로그인·내 프로젝트는 Footer가 첫 viewport 아래에 놓이도록 위의 본문 layout class를 최소 변경한다. 이 세 파일의 route, 서버 데이터 조회, API 계약, 페이지 콘텐츠는 변경하지 않는다.

모바일 미리보기는 이미 긴 흐름을 가지므로 `apps/bukae_analyze/app/mobile-preview/MobilePreviewLanding.tsx`를 수정하지 않고 기존 콘텐츠 끝에 카드를 소비한다.

`apps/bukae_analyze/app/layout.tsx`는 이번 변경의 대상이 아니다. 현재 사용자 소유의 React Grab 개발 스크립트를 그대로 보존하고 stage하지 않는다.

## 레이아웃 계약

- 푸터는 페이지의 일반 document flow 마지막에 놓인다.
- 홈·로그인·내 프로젝트 본문은 푸터 앞에서 최소 한 viewport 높이를 차지한다. 첫 화면은 본문/주요 CTA를 보여주고, 푸터 카드는 첫 화면 하단에 억지로 고정하지 않는다.
- 긴 내 프로젝트 화면에서는 목록 콘텐츠가 끝난 뒤 푸터 카드가 이어진다.
- 모바일 미리보기는 기존의 긴 콘텐츠 흐름을 유지하고, 그 끝에 동일한 카드만 추가한다.
- `position: fixed`, `position: sticky`, `position: absolute`를 푸터 또는 카드에 사용하지 않는다.
- 푸터를 viewport 밖으로 띄우거나 다른 stacking context 위에 겹치게 만들지 않는다. 분석 로딩 overlay, 설정 모달, 홈 이동 확인 모달과 시각적으로 겹치지 않아야 한다.
- 페이지의 기존 `flex-1`/`min-h-full` 구조를 우선 재사용한다. 소비자 페이지의 본문 높이나 route 구조를 푸터 때문에 재설계하지 않는다.
- 카드의 높이는 콘텐츠에 따라 자연스럽게 늘어나며, 주소가 좁은 화면에서 잘리지 않고 줄바꿈된다.

## 시각 계층

카드는 Bukae dark glass card로 표현한다.

1. 카드 상단에 작은 브랜드/저작권 영역을 두어 서비스 식별과 법적 고지를 먼저 인지하게 한다.
2. 사업자 정보는 `상호·대표자·사업자등록번호`를 짧은 정보 행으로, 주소는 별도 행으로 배치한다.
3. 이용약관과 개인정보처리방침은 카드 하단의 동일한 링크 그룹으로 유지한다.

시각 규칙:

- 어두운 반투명 배경, 얇은 밝은 테두리, 넉넉한 radius와 내부 여백을 사용한다.
- 본문 배경과 충분한 대비를 유지하되 기존 Bukae의 흰색/투명도 typography scale을 재사용한다.
- 사업자 정보 라벨은 보조 대비, 값은 본문 대비로 구분한다.
- 주소는 `break-keep` 또는 이에 준하는 자연스러운 한국어 줄바꿈을 사용하되 카드 너비를 넘기지 않는다.
- 링크는 기존 hover/focus 가시성을 유지하고 키보드로 접근 가능해야 한다.
- 카드에 별도 전화 아이콘, PG 로고, 결제 CTA를 넣지 않는다.

## 접근성·콘텐츠 규칙

- 푸터는 하나의 `<footer>` landmark로 유지한다.
- 사업자 정보는 화면 낭독기가 항목과 값을 함께 읽을 수 있는 명시적 label/value 구조를 사용한다.
- 외부 법적 링크는 기존 `target="_blank"`와 `rel="noopener noreferrer"`를 유지한다.
- 사업자등록번호와 주소는 시각적으로만 제공하지 않고 일반 텍스트로 렌더링한다.
- 대표전화가 없다는 사실을 `전화번호 미제공` 같은 사용자 문구로 노출하지 않는다. 단순히 해당 항목을 렌더링하지 않는다.

## 테스트 및 검증

### 컴포넌트 테스트

`HomeFooter.test.tsx`는 다음을 고정한다.

- `주식회사 콘텐트럭`, `박종인`, `614-87-03791`, 전체 주소가 표시된다.
- 기존 저작권·`이용약관`·`개인정보처리방침` 텍스트가 표시되고 링크 href/새 탭 보안 속성이 보존된다.
- 대표전화 텍스트, 전화번호 형태의 값, PG 결제 CTA/로고가 렌더링되지 않는다.
- `<footer>`와 dark glass 카드의 구조가 유지되고, 카드가 fixed/sticky/absolute 전용 클래스를 사용하지 않는다.

### 페이지 흐름 확인

다음 페이지별 테스트로 본문 wrapper의 `min-h`/`flex-1`과 Footer의 형제 순서를 고정한다.

- Modify: `apps/bukae_analyze/app/(shell)/projects/page.test.tsx` — 기존 footer-after-flexible-content 검증을 유지·보강한다.
- Create: `apps/bukae_analyze/app/(shell)/page.test.tsx` — 홈 본문과 Footer의 below-the-fold 순서를 검증한다.
- Create: `apps/bukae_analyze/app/login/page.test.tsx` — 로그인 본문과 Footer의 below-the-fold 순서를 검증한다.

이 검증은 공용 컴포넌트 테스트만으로는 보장할 수 없는 페이지별 구조를 보호한다.

모바일 미리보기는 기존의 긴 콘텐츠 끝에 Footer가 존재하는지 수동 확인한다. 모든 페이지 검증은 route, data-fetch, API 호출을 건드리지 않는다는 범위를 함께 확인한다.

### 실행 명령

```bash
pnpm --filter bukae_analyze exec vitest run \
  app/_components/HomeFooter.test.tsx \
  'app/(shell)/projects/page.test.tsx'
pnpm --filter bukae_analyze exec eslint \
  app/_components/HomeFooter.tsx \
  app/_components/HomeFooter.test.tsx
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze exec next build --webpack
git diff --check
```

Webpack production build는 반드시 `next build --webpack` 경로로 실행한다. E2E와 mock API는 이 순수 공용 푸터 변경의 필수 게이트가 아니며, 구현 단계에서 별도 시각 smoke가 필요할 때만 기존 격리 포트를 사용한다.

## Non-goals

- `app/layout.tsx`, `AppShell`, `Header`, 모달, 로딩 overlay 수정
- Footer를 fixed/sticky/absolute로 바꾸거나 viewport 위에 띄우는 동작
- 대표전화 추가 또는 전화번호 심사 대응
- PG사 가이드, Toss SDK, 결제/환불/영수증 UI 추가
- 새로운 약관/개인정보 문서 작성 또는 기존 URL 변경
- 홈·로그인·내 프로젝트·모바일 미리보기의 route/data-fetch/API 변경
- 모바일 전용 레이아웃 재설계
- 배포 설정, Vercel workflow, 환경변수, 서버 코드 변경

## Self-review 결과

- Placeholder 검사: `TBD`, `TODO`, 미완성 문구 없음.
- 모순 검사: 일반 flow 배치와 overlay 비겹침, 기존 링크 유지, 대표전화 제외가 모든 섹션에서 일관된다.
- 모호성 검사: 적용 컴포넌트와 세 개의 layout-only 소비자, 모바일 미리보기 예외, 고정 금지 position, 주소 줄바꿈, 테스트 명령을 파일 단위로 명시했다.
- 범위 검사: 공용 `HomeFooter`, 인접 컴포넌트/페이지 테스트, 세 소비자의 최소 viewport layout class만 구현 대상으로 제한했으며 route/data/API와 사용자 dirty `app/layout.tsx`는 명시적으로 제외했다.
