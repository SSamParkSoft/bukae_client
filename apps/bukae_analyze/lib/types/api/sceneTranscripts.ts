import { z } from 'zod'

const SceneTranscriptItemSchema = z.object({
  sceneNumber: z.number(),
  sceneRole: z.string().optional(),
  timeRange: z.string().optional(),
  startTimeSec: z.number().optional(),
  endTimeSec: z.number().optional(),
  durationSec: z.number().optional(),
  visualSummary: z.string().optional(),
  spokenTranscript: z.string().optional(),
  spokenTranscriptInference: z.boolean().optional(),
  spokenTranscriptInferenceReason: z.string().optional(),
  spokenTranscriptInaccurate: z.boolean().optional(),
  spokenTranscriptInaccurateReason: z.string().optional(),
  speechRecognitionTranscript: z.string().optional(),
  onScreenText: z.array(z.string()).optional(),
  on_screen_text: z.array(z.string()).optional(),
  overlayText: z.array(z.string()).optional(),
  overlay_text: z.array(z.string()).optional(),
  displayScript: z.string().optional(),
  display_script: z.string().optional(),
  displayScriptSource: z.string().nullable().optional(),
  display_script_source: z.string().nullable().optional(),
  scriptSource: z.string().optional(),
  script_source: z.string().optional(),
  transcriptAvailability: z.string().optional(),
  transcript_availability: z.string().optional(),
  confidence: z.string().optional(),
  notes: z.string().optional(),
})

export const SceneTranscriptsResponseSchema = z.object({
  projectId: z.string().optional(),
  benchmarkSubmissionId: z.string().optional(),
  benchmarkAnalysisId: z.string().optional(),
  submissionStatus: z.string().optional(),
  analysisStatus: z.string().optional(),
  analysisVersion: z.string().optional(),
  sourceUrl: z.string().optional(),
  normalizedSourceUrl: z.string().optional(),
  platformType: z.string().optional(),
  language: z.string().optional(),
  available: z.boolean().optional(),
  unavailableReason: z.string().nullable().optional(),
  sceneCount: z.number().optional(),
  totalDurationSec: z.number().optional(),
  transcriptMode: z.enum(['subtitle_dominant', 'mixed_narration_subtitle']).nullable().optional(),
  scenes: z.array(SceneTranscriptItemSchema).optional(),
})

export type SceneTranscriptsResponseDto = z.infer<typeof SceneTranscriptsResponseSchema>
export type SceneTranscriptItemDto = z.infer<typeof SceneTranscriptItemSchema>
