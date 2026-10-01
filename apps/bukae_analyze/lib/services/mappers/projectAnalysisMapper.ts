import type {
  ProjectPollingState,
} from '@/lib/types/domain'
import type {
  ProjectDetailDto,
} from '@/lib/types/api/project'
import { createProjectWorkflow } from '@/lib/types/domain'
import { normalizeFailureMessage } from '@/lib/utils/failureMessage'

function firstNonEmptyMessage(
  ...messages: Array<string | null | undefined>
): string | null {
  return messages.find((message) => message?.trim()) ?? null
}

export function mapProjectPollingState(dto: ProjectDetailDto): ProjectPollingState {
  const currentStep = dto.currentStep ?? null

  return {
    projectStatus: dto.status,
    currentStep,
    platformType: dto.platformType ?? null,
    workflow: createProjectWorkflow({
      status: dto.status,
      currentStep,
    }),
    activeBriefVersionId: dto.activeBriefVersionId ?? null,
    lastSummary: dto.lastSummary ?? null,
    errorMessage: normalizeFailureMessage(firstNonEmptyMessage(
      dto.failure?.summary,
      dto.failure?.message,
      dto.lastErrorMessage
    )),
  }
}
