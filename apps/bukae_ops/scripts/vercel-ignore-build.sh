#!/bin/bash
# Vercel "Ignored Build Step" 스크립트
#
# 사용법: Vercel 프로젝트 설정 → "Ignored Build Step" 필드에 아래 명령어 입력
#   bash apps/bukae_ops/scripts/vercel-ignore-build.sh
#
# 동작:
#   - ops 관련 파일 변경 없음 → exit 0 → Vercel이 빌드 스킵
#   - ops 관련 파일 변경 있음 → exit 1 → Vercel이 빌드 실행

git diff --quiet "${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}..${VERCEL_GIT_COMMIT_SHA:-HEAD}" -- apps/bukae_ops packages pnpm-lock.yaml package.json
