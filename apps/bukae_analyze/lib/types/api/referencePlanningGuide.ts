import { z } from 'zod'

export const ReferencePlanningGuideSchema = z.object({
  version: z.literal('reference-analysis-planning-guide.v1'),
  // Validate whitespace without trimming the canonical server instructions.
  instructions: z.string().refine((value) => value.trim().length > 0),
})
