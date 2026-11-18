# Bukae Client

AI 기반 숏폼 영상 자동화 서비스 **부캐(Bukae)** 의 프론트엔드 모노레포입니다.
사용자 분석 앱과 내부 운영 앱을 이 레포에서 관리합니다.

---

## 앱 구성

| 앱 | 포트 | 역할 | 상태 |
|----|------|------|------|
| `apps/bukae_analyze` | 3002 | 실제 사용자용 SaaS 서비스 Bukae (숏츠 분석 및 촬영 스크립트 자동화) | ✅ 운영 중 |
| `apps/bukae_ops` | 3003 | 내부 운영 대시보드 | ✅ 운영 중 |

---

## PR 전 빌드 확인

PR 머지 전 아래 세 가지를 반드시 통과해야 합니다.

```bash
# 1. 타입 체크
pnpm typecheck

# 2. 린트 체크
pnpm lint

# 3. Webpack(Next.js) 빌드 체크
pnpm --filter bukae_"name" exec next build --webpack
```

CI(`lint.yml`, `build-check.yml`)가 `develop` 브랜치 푸시 시 자동으로 실행합니다.

---

## 네이티브 피드백 활성화

백엔드 피드백 접수 및 처리 설정을 먼저 활성화하고 검증한 뒤, Analyze 빌드에
`NEXT_PUBLIC_NATIVE_FEEDBACK_ENABLED=true`를 설정합니다. 기본 버튼은 기존 폼을 엽니다.
기본 버튼으로 복원하면 기기에 보관된 네이티브 의견의 전송이 멈추며, 다시 활성화하면
같은 계정에서 전송을 재개합니다.

## 기술 스택

### 공통

| 분류 | 기술 |
|------|------|
| 프레임워크 | Next.js 16 (App Router) · React 19 · TypeScript 5 |
| 패키지 매니저 | pnpm workspace (Node >=24) |
| UI / 스타일링 | TailwindCSS 4 · shadcn/ui (Radix UI) |
| 인프라 | Supabase (인증·DB·스토리지) |

### 앱별

| 앱 | 추가 기술 |
|----|----------|
| `bukae_analyze` | TanStack React Query 5 · Zustand 5 · Framer Motion |
| `bukae_ops` | TanStack React Query 5 · Zustand 5 |
