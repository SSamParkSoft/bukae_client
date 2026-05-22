import type { PlanningSession } from '@/lib/types/domain'
import { create } from 'zustand'

export interface Pt1AnswerDraftCache {
  selectedAnswers: Record<string, string>
  customAnswers: Record<string, string>
  fieldAnswers: Record<string, Record<string, string>>
}

interface AnalyzeWorkflowStore {
  planningSessionByProjectId: Record<string, PlanningSession>
  pt1AnswerDraftByKey: Record<string, Pt1AnswerDraftCache>
  getCachedPlanningSession: (projectId: string) => PlanningSession | null
  cachePlanningSession: (projectId: string, session: PlanningSession) => void
  getCachedPt1AnswerDraft: (key: string) => Pt1AnswerDraftCache | null
  cachePt1AnswerDraft: (key: string, draft: Pt1AnswerDraftCache) => void
}

const INITIAL_STATE = {
  planningSessionByProjectId: {} as Record<string, PlanningSession>,
  pt1AnswerDraftByKey: {} as Record<string, Pt1AnswerDraftCache>,
}

export const useAnalyzeWorkflowStore = create<AnalyzeWorkflowStore>()((set, get) => ({
  ...INITIAL_STATE,
  getCachedPlanningSession: (projectId) => (
    get().planningSessionByProjectId[projectId] ?? null
  ),
  cachePlanningSession: (projectId, session) => {
    set((state) => ({
      planningSessionByProjectId: {
        ...state.planningSessionByProjectId,
        [projectId]: session,
      },
    }))
  },
  getCachedPt1AnswerDraft: (key) => (
    get().pt1AnswerDraftByKey[key] ?? null
  ),
  cachePt1AnswerDraft: (key, draft) => {
    set((state) => ({
      pt1AnswerDraftByKey: {
        ...state.pt1AnswerDraftByKey,
        [key]: draft,
      },
    }))
  },
}))
