import type { OpsEventRow } from './types'

export function getOpsEventUserEmail(event: OpsEventRow): string | null {
  const value = event.metadata.userEmail

  return typeof value === 'string' && value.trim() ? value.trim() : null
}
