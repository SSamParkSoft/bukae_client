import type { GenerationResponseDto } from './generation'

export const DIRECT_BENCHMARK_GENERATION_MODE = 'DIRECT_BENCHMARK_V1' as const
export const SHOOTING_GUIDE_SCRIPT_OUTPUT_PROFILE = 'SHOOTING_GUIDE_SCRIPT_V1' as const

export interface DirectBenchmarkGenerationRequestDto {
  sourceType: 'BENCHMARK'
  benchmarkAnalysisId: string
  outputProfile: typeof SHOOTING_GUIDE_SCRIPT_OUTPUT_PROFILE
}

export type DirectBenchmarkGenerationResponseDto = GenerationResponseDto
