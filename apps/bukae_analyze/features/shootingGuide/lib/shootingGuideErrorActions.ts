import type { ResolvedAppError } from '@/lib/errors/appError'

export function getShootingGuideErrorActions(
  error: ResolvedAppError,
  refresh: () => void
) {
  switch (error.kind) {
    case 'auth_expired':
      return [{ label: '다시 로그인', href: '/login' }]
    case 'forbidden':
      return [{ label: '처음으로', href: '/' }]
    case 'project_expired':
      return [{ label: '프로젝트 목록으로', href: '/projects?notice=project-expired' }]
    case 'invalid_project_state':
      return [{ label: '새 프로젝트 시작', href: '/' }]
    case 'server_error':
    case 'network_error':
      return [
        { label: '새로고침', onClick: refresh },
        { label: '처음으로', href: '/', variant: 'secondary' as const },
      ]
    case 'missing_result':
    case 'unknown':
    default:
      return [
        { label: '새로고침', onClick: refresh },
        { label: '새 프로젝트 시작', href: '/', variant: 'secondary' as const },
      ]
  }
}
