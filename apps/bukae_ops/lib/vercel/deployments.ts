import 'server-only'

export interface VercelDeploymentSummary {
  id: string
  url: string | null
  state: string | null
  target: string | null
  branch: string | null
  createdAt: string | null
}

function getOptionalEnv(name: string): string | null {
  const value = process.env[name]
  return value?.trim() || null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function getDateFromMillis(value: unknown): string | null {
  return typeof value === 'number' ? new Date(value).toISOString() : null
}

function getDeploymentBranch(deployment: Record<string, unknown>): string | null {
  if (!isRecord(deployment.meta)) return null

  return getString(deployment.meta.githubCommitRef) ??
    getString(deployment.meta.gitlabCommitRef) ??
    getString(deployment.meta.bitbucketCommitRef) ??
    getString(deployment.meta.branch)
}

export async function getLatestProductionDeployment(): Promise<VercelDeploymentSummary | null> {
  const token = getOptionalEnv('OPS_VERCEL_ACCESS_TOKEN')
  const teamId = getOptionalEnv('OPS_VERCEL_TEAM_ID')
  const projectId = getOptionalEnv('OPS_VERCEL_PROJECT_ID')

  if (!token || !projectId) return null

  const url = new URL('https://api.vercel.com/v6/deployments')
  url.searchParams.set('projectId', projectId)
  url.searchParams.set('target', 'production')
  url.searchParams.set('limit', '1')
  if (teamId) url.searchParams.set('teamId', teamId)

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  }).catch(() => null)

  if (!response?.ok) return null

  const body = await response.json().catch(() => null)
  if (!isRecord(body) || !Array.isArray(body.deployments)) return null

  const deployment = body.deployments.find(isRecord)
  if (!deployment) return null

  return {
    id: getString(deployment.uid) ?? getString(deployment.id) ?? 'unknown',
    url: getString(deployment.url),
    state: getString(deployment.state),
    target: getString(deployment.target),
    branch: getDeploymentBranch(deployment),
    createdAt: getDateFromMillis(deployment.createdAt),
  }
}
