const CHATBOT_ENTRY_HANDOFF_STORAGE_PREFIX = 'bukae_analyze:chatbot-entry:'

export interface ChatbotEntryHandoffPayload {
  projectId: string
  planningSessionId: string
  answeredQuestionIds: string[]
  createdAt: number
}

function getStorageKey(handoffId: string): string {
  return `${CHATBOT_ENTRY_HANDOFF_STORAGE_PREFIX}${handoffId}`
}

function createHandoffId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function createChatbotEntryHandoff(
  payload: Omit<ChatbotEntryHandoffPayload, 'createdAt'>
): string | null {
  if (typeof window === 'undefined') return null

  try {
    const handoffId = createHandoffId()
    window.sessionStorage.setItem(getStorageKey(handoffId), JSON.stringify({
      ...payload,
      createdAt: Date.now(),
    }))
    return handoffId
  } catch {
    return null
  }
}

export function getChatbotEntryHandoff(
  handoffId: string | null
): ChatbotEntryHandoffPayload | null {
  if (!handoffId || typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(getStorageKey(handoffId))
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<ChatbotEntryHandoffPayload>
    if (typeof parsed.projectId !== 'string') return null
    if (typeof parsed.planningSessionId !== 'string') return null
    if (!Array.isArray(parsed.answeredQuestionIds)) return null
    if (!parsed.answeredQuestionIds.every((id) => typeof id === 'string')) return null
    if (typeof parsed.createdAt !== 'number') return null

    return {
      projectId: parsed.projectId,
      planningSessionId: parsed.planningSessionId,
      answeredQuestionIds: parsed.answeredQuestionIds,
      createdAt: parsed.createdAt,
    }
  } catch {
    return null
  }
}

export function clearChatbotEntryHandoff(handoffId: string | null): void {
  if (!handoffId || typeof window === 'undefined') return

  try {
    window.sessionStorage.removeItem(getStorageKey(handoffId))
  } catch {
    return
  }
}
