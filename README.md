# Bukae Client

AI 기반 숏폼 영상 자동화 서비스 **부캐(Bukae)** 의 프론트엔드 모노레포입니다.  
크리에이터 대시보드, 분석, 운영 등 **모든 클라이언트 앱**이 이 레포 하나에 관리됩니다.

---

## 앱 구성

| 앱 | 포트 | 역할 | 상태 |
|----|------|------|------|
| `apps/bukae_analyze` | 3002 | 실제 사용자용 SaaS 서비스 Bukae (숏츠 분석 및 촬영 스크립트 자동화) | ✅ 운영 중 |
| `apps/bukae_ops` | 3003 | 내부 운영 대시보드 | ✅ 운영 중 |
| `apps/bukae_creator` | 3000 | 크리에이터 대시보드 (영상 제작 전 과정) | ⏸ 미사용 |
| `apps/bukae_viewer` | 3001 | 상품 구매 연결 미니홈페이지 | ⏸ 미사용 |

---

## PR 전 빌드 확인

PR 머지 전 아래 세 가지를 반드시 통과해야 합니다.

```bash
# 1. 타입 체크
pnpm typecheck

# 2. 린트 체크
pnpm lint

# 3. Webpack(Next.js) 빌드 체크 (bukae_analyze)
# pnpm build:analyze는 Turbopack 빌드가 멈출 수 있으므로 아래 명령 사용
pnpm --filter bukae_analyze exec next build --webpack
```

CI(`lint.yml`, `build-check.yml`)가 `develop` 브랜치 푸시 시 자동으로 실행합니다.

---

## 기술 스택

### 공통

| 분류 | 기술 |
|------|------|
| 프레임워크 | Next.js 16 (App Router) · React 19 · TypeScript 5 |
| 패키지 매니저 | pnpm workspace (Node >=24) |
| UI / 스타일링 | TailwindCSS 4 · shadcn/ui (Radix UI) |
| 인프라 | Supabase (인증·DB·스토리지) · Upstash Redis (레이트리밋) |

### 앱별

| 앱 | 추가 기술 |
|----|----------|
| `bukae_analyze` | TanStack React Query 5 · Zustand 5 · Framer Motion |
| `bukae_ops` | TanStack React Query 5 · Zustand 5 |
| `bukae_creator` | PixiJS 8 · Fabric.js 7 · FFmpeg WASM · Google Cloud TTS · ElevenLabs · GSAP |
