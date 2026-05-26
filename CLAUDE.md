# CLAUDE.md

This repository is the Bukae frontend monorepo.

## Active Apps

- `apps/bukae_analyze` — user-facing analysis app, port `3002`
- `apps/bukae_ops` — internal operations dashboard, port `3003`

## Common Commands

```bash
pnpm install
pnpm dev:analyze
pnpm dev:ops
pnpm lint
pnpm typecheck
pnpm build:analyze
pnpm build:ops
```

The default `pnpm dev`, `pnpm build`, and `pnpm start` commands target `bukae_analyze`.

## Notes

- Apps use Next.js App Router, React, TypeScript, and pnpm workspaces.
- Keep app-specific environment variables in each app directory and never commit secrets.
- Before shipping changes, run lint, typecheck, and the relevant app build.
