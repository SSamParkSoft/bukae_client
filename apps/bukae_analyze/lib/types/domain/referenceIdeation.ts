export type ReferenceIdeationStatus =
  | 'QUEUED'
  | 'ANALYZING'
  | 'PERSISTING'
  | 'COMPLETED'
  | 'FAILED'
  | 'EXPIRED'

export interface ReferenceIdeationSourceSelection {
  sourceId: string
  referenceAnalysisId: string
}

export interface ReferenceIdeationCreateRequest {
  sources: ReferenceIdeationSourceSelection[]
}

export interface ReferenceIdeationSource {
  sourceId: string
  referenceAnalysisId: string
  platform: string | null
  platformVideoId: string | null
  sourceUrl: string | null
  thumbnailUrl: string | null
}

export interface ReferenceIdeationFailure {
  code: string
  message: string
  retryable: boolean
}

export interface ReferenceIdeationTopicStyleTransferIdea {
  type: 'TOPIC_STYLE_TRANSFER'
  topicSourceId: string
  styleSourceId: string
  title: string
  direction: string
  explanation: string
  productionExample: string
  hookExample: string
  derivationSummary: string
}

export interface ReferenceIdeationFrameworkApplicationIdea {
  type: 'FRAMEWORK_APPLICATION'
  title: string
  direction: string
  frameworkExplanation: string
  sourceApplications: {
    a: string
    b: string
  }
  expansionExplanation: string
  expansionExample: string
  contentExample: {
    title: string
    developmentExplanation: string
  }
  derivationSummary: string
}

export interface ReferenceIdeationFormatCreationIdea {
  type: 'FORMAT_CREATION'
  title: string
  direction: string
  sourcePrincipleExplanation: string
  newFormatExplanation: string
  applicationExamples: [string, string, string, string]
  sharedDevelopmentExplanation: string
  hookExample: string
  derivationSummary: string
}

export type ReferenceIdeationIdea =
  | ReferenceIdeationTopicStyleTransferIdea
  | ReferenceIdeationFrameworkApplicationIdea
  | ReferenceIdeationFormatCreationIdea

export interface ReferenceIdeationResult {
  schemaVersion: 'reference-ideation.v1'
  ideas: [
    ReferenceIdeationTopicStyleTransferIdea,
    ReferenceIdeationTopicStyleTransferIdea,
    ReferenceIdeationFrameworkApplicationIdea,
    ReferenceIdeationFormatCreationIdea,
  ]
}

export interface ReferenceIdeation {
  schemaVersion: 'reference-ideation-response.v1'
  referenceIdeationId: string
  sourceIds: [string, string]
  sources: [ReferenceIdeationSource, ReferenceIdeationSource]
  status: ReferenceIdeationStatus
  promptUnlocked: boolean
  reportUnlocked: boolean
  failure: ReferenceIdeationFailure | null
  result: ReferenceIdeationResult | null
  createdAt: string | null
  updatedAt: string | null
}

export interface ReferenceIdeationHistory {
  schemaVersion: 'reference-ideation-history.v1'
  items: ReferenceIdeation[]
  limit: number
  offset: number
  hasMore: boolean
}

export type ReferenceIdeationArtifactType = 'PROMPT' | 'REPORT'

export interface ReferenceIdeationArtifactUnlock {
  referenceIdeationId: string
  artifactType: ReferenceIdeationArtifactType
  unlocked: true
  chargedNow: boolean
  chargedCredits: number
  remainingBalance: number
  promptUnlocked: boolean
  reportUnlocked: boolean
  idempotentReplay: boolean
}
