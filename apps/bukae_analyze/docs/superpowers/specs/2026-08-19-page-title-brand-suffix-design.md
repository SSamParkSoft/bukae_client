# 페이지 title 브랜드 suffix 설계

## 목표

브라우저 탭과 Next.js page metadata의 title을 중앙에서 일관되게 정리한다.

- root/default title은 정확히 `Bukae(부캐)`다.
- 일반 route title은 기존 페이지명 뒤에 정확히 ` | Bukae(부캐)`를 붙인다.
- 레퍼런스 인텔리전스 route의 페이지명은 `레퍼런스 분석`으로 바꾸며 최종 title은 `레퍼런스 분석 | Bukae(부캐)`다.
- 일반 Next.js route인 `촬영가이드`와 `/shooting-guide/document`는 포함한다. generated standalone print/PDF document의 직접 `<title>`만 이 설계 범위에서 제외한다.

## 현재 구조

- `/Users/phw/bukae_client/apps/bukae_analyze/app/layout.tsx`가 root `Metadata`를 정의한다.
- 현재 root title 설정은 `title.default = DEFAULT_TITLE`, `title.template = '%s | Bukae'`다.
- `/Users/phw/bukae_client/apps/bukae_analyze/lib/seo.ts`가 `SITE_NAME`과 `DEFAULT_TITLE`을 제공한다.
- 일반 route의 `metadata.title`은 root layout의 `title.template`을 상속한다. 따라서 route마다 suffix를 직접 하드코딩하지 않는다.
- `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/reference/page.tsx`만 현재 raw page title이 `레퍼런스 인텔리전스`다.
- `app/(shell)/layout.tsx`에는 별도 metadata가 없고, error boundary는 일반 page metadata를 정의하지 않는다.

## 최종 title 계약

| 대상 | raw metadata title | 브라우저 탭 최종 title |
| --- | --- | --- |
| root `/` 및 default | `Bukae(부캐)` | `Bukae(부캐)` |
| `/login` | `로그인` | `로그인 | Bukae(부캐)` |
| `/pricing` | `요금제` | `요금제 | Bukae(부캐)` |
| `/mobile-preview` | `Bukae(부캐) - AI 숏폼 영상 기획 서비스` | `Bukae(부캐) - AI 숏폼 영상 기획 서비스 | Bukae(부캐)` |
| `/oauth/callback` | `인증 처리` | `인증 처리 | Bukae(부캐)` |
| `/oauth/finalize` | `인증 완료` | `인증 완료 | Bukae(부캐)` |
| `/reference` | `레퍼런스 분석` | `레퍼런스 분석 | Bukae(부캐)` |
| `/projects` | `내 프로젝트` | `내 프로젝트 | Bukae(부캐)` |
| `/analysis` | `AI 분석` | `AI 분석 | Bukae(부캐)` |
| `/ai-planning` | `AI 기획` | `AI 기획 | Bukae(부캐)` |
| `/planning-setup` | `기획 프리세팅` | `기획 프리세팅 | Bukae(부캐)` |
| `/shooting-guide` | `촬영가이드` | `촬영가이드 | Bukae(부캐)` |
| `/shooting-guide/document` | `촬영가이드 문서` | `촬영가이드 문서 | Bukae(부캐)` |

`/home`은 `/`로 redirect하므로 root default를 사용한다. `/oauth/callback`은 `/oauth/finalize`로 redirect될 수 있지만, route metadata 계약은 표의 raw title을 유지한다.

## 설계

### 중앙 metadata 재사용

`/Users/phw/bukae_client/apps/bukae_analyze/lib/seo.ts`에 기존 `SITE_NAME`과 분리된 `PAGE_TITLE_SUFFIX = 'Bukae(부캐)'`를 둔다. `SITE_NAME`은 applicationName, Open Graph siteName, structured data에 사용되므로 `Bukae(부캐)`로 변경하지 않는다.

`/Users/phw/bukae_client/apps/bukae_analyze/app/layout.tsx`는 다음 계약을 사용한다.

- `title.default`: `DEFAULT_TITLE`이며 값은 정확히 `Bukae(부캐)`다.
- `title.template`: `%s | ${PAGE_TITLE_SUFFIX}`다.
- root Open Graph/Twitter title은 root default title을 사용해 `Bukae(부캐)`를 유지한다.

이 방식은 route별 suffix 중복과 client-side `document.title` 동기화를 만들지 않는다. `generateMetadata`, route별 suffix 문자열, client `document.title` 변경은 추가하지 않는다.

### route 명칭

`/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/reference/page.tsx`의 raw metadata title만 `레퍼런스 분석`으로 변경한다. 중앙 template이 최종 suffix를 적용한다.

### Open Graph/Twitter title 경계

이 요구의 title은 browser tab으로 렌더링되는 Next.js `metadata.title` 계약이다. `app/mobile-preview/page.tsx`의 명시적인 Open Graph/Twitter `title`은 공유 카드용 metadata이므로 기본 구현에서 별도 suffix를 붙이지 않는다. root Open Graph/Twitter title만 root default와 동일하게 `Bukae(부캐)`를 사용한다.

## 범위와 예외

- 포함: root default, 일반 page metadata title template, `/reference` raw title 변경, metadata focused test.
- 포함: `app/(shell)/shooting-guide/page.tsx`와 `app/shooting-guide/document/page.tsx`는 일반 Next.js route이므로 중앙 template suffix를 적용한다.
- 제외: `features/shootingGuide/lib/shootingGuidePrintDocument.ts`의 generated standalone print/PDF HTML 직접 `<title>촬영가이드 & 스크립트</title>`. 이는 browser tab metadata가 아니다.
- `/app/home/page.tsx`는 redirect alias라 자체 title을 만들지 않으며 `/` default가 적용된다.
- `app/error.tsx`와 `app/(shell)/error.tsx`는 error boundary UI라 별도 Metadata를 export하지 않는다. 정상 route 문서의 metadata/root default를 유지한다.
- `app/global-error.tsx`는 root document를 직접 반환하는 Next.js fatal fallback이라 일반 Metadata API와 root template이 적용되는 page route가 아니다. 별도 fatal-error title 요구가 생기기 전에는 변경하지 않는다.
- API, `llms.txt`, robots, sitemap과 UI 내부 heading/feedback title은 browser tab title 계약 대상이 아니다.

## 최소 영향 파일

구현 승인 시 예상 변경 파일은 다음으로 제한한다.

- `/Users/phw/bukae_client/apps/bukae_analyze/lib/seo.ts`
- `/Users/phw/bukae_client/apps/bukae_analyze/app/layout.tsx`
- `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/reference/page.tsx`
- metadata 계약을 검증하는 focused test 1개 추가 또는 기존 metadata test 보강

기존 route 파일에 suffix를 반복해 추가하거나 client component를 변경하지 않는다.

## 검증

- metadata focused test에서 root `default`, root `template`, `/reference` raw title, suffix의 정확한 철자를 확인한다.
- headless browser 또는 개발 서버에서 `/`, `/login`, `/mobile-preview`, `/reference`, `/projects`, `/analysis`, `/ai-planning`, `/planning-setup`, `/shooting-guide`, `/shooting-guide/document`의 `document.title`이 계약된 문자열과 일치하는지 확인한다. redirect route는 최종 URL의 title을 확인한다.
- `pnpm lint`
- `pnpm typecheck`
- `pnpm exec next build --webpack`
- `git diff --check`

generated standalone print/PDF 직접 `<title>`만 browser title 검증 대상에서 제외했음을 테스트 결과에 명시한다.

## Self-review

- Placeholder scan: PASS — 미정 placeholder, TODO, 임시 문자열이 없다.
- Contradiction scan: PASS — 일반 `/shooting-guide` route와 `/shooting-guide/document`를 포함하고 generated standalone print/PDF 직접 `<title>`만 제외한다는 확정 규칙을 최종 title 표·범위·검증에 동일하게 반영했다.
- Scope scan: PASS — 설계 문서가 지정한 중앙 metadata 3개 구현 파일과 focused test만 제안하며, route별 hardcode/client `document.title`을 금지한다.
- Ambiguity scan: PASS — root/default, 일반 route, `/reference`, Open Graph/Twitter, error boundary, global-error, redirect alias, standalone print의 title 적용 여부를 각각 명시했다.
- Verification scan: PASS — metadata, lint, typecheck, Webpack, diff 검증과 browser title 확인 경로가 명시되어 있다.
