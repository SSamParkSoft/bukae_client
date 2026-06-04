import type { BenchmarkAnalysisResponseDto } from '@/lib/types/api/benchmarkAnalysis'
import type {
  AnalysisProgressState,
  AnalysisPollingState,
  AnalysisSnapshot,
  HookAnalysis,
  StorySegment,
  ThumbnailAnalysis,
  VideoAnalysis,
  VideoAnalysisResult,
  VideoStructureAnalysis,
  ViralPointCard,
} from '@/lib/types/domain'
import { normalizeFailureMessage } from '@/lib/utils/failureMessage'

const SCENE_ROLE_LABEL: Record<string, string> = {
  hook: '훅',
  problem_setup: '문제 제기',
  proof_or_demo: '증명/데모',
  cta: 'CTA',
  resolution: '해결',
  outro: '아웃트로',
}

function hasMeaningfulText(value: string | null | undefined): boolean {
  return Boolean(value?.trim())
}

function firstNonEmptyMessage(
  ...messages: Array<string | null | undefined>
): string | null {
  return messages.find(hasMeaningfulText) ?? null
}

function clampPercent(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) return null
  return Math.min(100, Math.max(0, Math.round(value)))
}

function mapAnalysisProgress(
  dto: BenchmarkAnalysisResponseDto
): AnalysisProgressState | null {
  const progress = dto.analysisProgress
  if (!progress) return null

  return {
    stage: progress.stage ?? null,
    status: progress.status ?? null,
    percent: clampPercent(progress.percent),
    stageIndex: progress.stageIndex ?? null,
    stageLabel: progress.stageLabel ?? null,
    stageTotal: progress.stageTotal ?? null,
    updatedAt: progress.updatedAt ?? null,
  }
}

function hasAnalysisContent(dto: BenchmarkAnalysisResponseDto): boolean {
  const tabs = dto.normalized_analysis_tabs

  return Boolean(
    hasMeaningfulText(tabs?.hook?.coreAnalysis) ||
    (tabs?.hook?.evidence?.length ?? 0) > 0 ||
    hasMeaningfulText(tabs?.thumbnail?.coreAnalysis) ||
    hasMeaningfulText(tabs?.thumbnail?.mainText) ||
    (tabs?.thumbnail?.evidence?.length ?? 0) > 0 ||
    (tabs?.thumbnail?.colors?.length ?? 0) > 0 ||
    (tabs?.structure?.scenes?.length ?? 0) > 0 ||
    hasMeaningfulText(tabs?.structure?.targetAudience) ||
    (tabs?.structure?.targetAudienceKeywords?.length ?? 0) > 0 ||
    (tabs?.structure?.editingDirections?.length ?? 0) > 0 ||
    hasMeaningfulText(tabs?.structure?.trendContext) ||
    hasMeaningfulText(tabs?.structure?.ctaStrategy) ||
    hasMeaningfulText(tabs?.structure?.directorComment) ||
    hasMeaningfulText(tabs?.structure?.director_comment) ||
    hasMeaningfulText(dto.hookSummary) ||
    hasMeaningfulText(dto.editPace) ||
    hasMeaningfulText(dto.subtitleStyleSummary) ||
    hasMeaningfulText(dto.narrationStyleSummary) ||
    hasMeaningfulText(dto.persuasionStructureSummary) ||
    hasMeaningfulText(dto.targetAudienceGuess) ||
    hasMeaningfulText(dto.benchmarkProfile?.profile_summary) ||
    hasMeaningfulText(dto.benchmarkProfile?.target_audience_guess)
  )
}

function parseHookRangeSec(hookRange: string): number {
  const match = hookRange.match(/~(\d+(\.\d+)?)초/)
  return match ? parseFloat(match[1]) : 0
}

function parseAvgCutLengthFromEvidence(evidence: string[]): number | undefined {
  for (const item of evidence) {
    const match = item.match(/평균 컷 길이[:\s]+(\d+(\.\d+)?)초/)
    if (match) return parseFloat(match[1])
  }
  return undefined
}

function translateSceneRole(role: string): string {
  return SCENE_ROLE_LABEL[role] ?? role
}

function normalizePacing(raw: string): HookAnalysis['pacing'] {
  const lower = raw.toLowerCase()
  if (lower === 'fast') return 'fast'
  if (lower === 'medium') return 'medium'
  return 'slow'
}

const KOREAN_COLOR_HEX_ALIASES: Record<string, string> = {
  검은색: '#111111',
  검정색: '#111111',
  흰색: '#FFFFFF',
  하얀색: '#FFFFFF',
  빨간색: '#EF4444',
  붉은색: '#EF4444',
  불꽃색: '#FF5A1F',
  파란색: '#3B82F6',
  푸른색: '#3B82F6',
  초록색: '#22C55E',
  녹색: '#22C55E',
  노란색: '#FACC15',
  보라색: '#A855F7',
  분홍색: '#EC4899',
  핑크색: '#EC4899',
  주황색: '#F97316',
  회색: '#9CA3AF',
  은색: '#D1D5DB',
  금색: '#F59E0B',
  갈색: '#92400E',
  베이지색: '#D6B98C',
}

function normalizeHexColor(value: string): string | null {
  const text = value.trim()
  if (!text) return null

  const sixDigitHex = text.match(/^#?([0-9a-fA-F]{6})$/)
  if (sixDigitHex) return `#${sixDigitHex[1].toUpperCase()}`

  const threeDigitHex = text.match(/^#?([0-9a-fA-F]{3})$/)
  if (threeDigitHex) {
    return `#${threeDigitHex[1].toUpperCase().split('').map((char) => `${char}${char}`).join('')}`
  }

  return KOREAN_COLOR_HEX_ALIASES[text] ?? null
}

function normalizeThumbnailColors(colors: string[] | undefined): string[] {
  const normalized: string[] = []

  colors?.forEach((color) => {
    const hex = normalizeHexColor(color)
    if (hex && !normalized.includes(hex)) normalized.push(hex)
  })

  return normalized
}

function mapThumbnailAnalysis(dto: BenchmarkAnalysisResponseDto): ThumbnailAnalysis {
  const thumbnail = dto.normalized_analysis_tabs?.thumbnail
  const sourceMetadata = dto.normalized_analysis_tabs?.source?.metadata

  return {
    imageUrl: thumbnail?.imageUrl ?? sourceMetadata?.thumbnail_url ?? '',
    mainText: thumbnail?.mainText ?? '',
    colors: normalizeThumbnailColors(thumbnail?.colors),
    ctrGrade: thumbnail?.ctrGrade ?? '',
    why: thumbnail?.coreAnalysis,
    evidence: thumbnail?.evidence ?? [],
    textRatio: thumbnail?.textRatio,
    layoutComposition: thumbnail?.layoutComposition,
    facePresence: thumbnail?.facePresence,
    numberEmphasis:
      thumbnail?.numberEmphasis === undefined
        ? undefined
        : thumbnail.numberEmphasis
          ? '있음'
          : '없음',
    emotionTrigger: thumbnail?.emotionTrigger,
  }
}

function mapHookAnalysis(dto: BenchmarkAnalysisResponseDto): HookAnalysis {
  const hook = dto.normalized_analysis_tabs?.hook
  const sourceMetadata = dto.normalized_analysis_tabs?.source?.metadata
  const hookRange = hook?.coreCard?.hookRange ?? '0~0초'
  const durationSec = sourceMetadata?.duration_sec
  const avgCutLengthSec =
    hook?.scene_pacing_metrics?.avg_cut_duration_sec ??
    parseAvgCutLengthFromEvidence(hook?.evidence ?? [])

  return {
    hookRange,
    durationSec: parseHookRangeSec(hookRange),
    videoLengthMin:
      typeof durationSec === 'number'
        ? durationSec / 60
        : undefined,
    avgCutLengthSec,
    openingType: hook?.coreCard?.openingType ?? '',
    emotionTrigger: hook?.coreCard?.emotionTrigger ?? '',
    pacing: normalizePacing(hook?.coreCard?.pacing ?? 'slow'),
    why: hook?.coreAnalysis ?? dto.hookSummary ?? '',
    evidence: hook?.evidence ?? [],
    viewerPositioning: hook?.insightBox?.viewerPositioning,
    visualHook: hook?.insightBox?.visualHook,
    firstSentence: hook?.insightBox?.firstSentence,
  }
}

function mapStoryStructure(dto: BenchmarkAnalysisResponseDto): StorySegment[] {
  const scenes = dto.normalized_analysis_tabs?.structure?.scenes ?? []

  return scenes.map((scene) => ({
    timeframe: scene.time_range,
    title: translateSceneRole(scene.scene_role),
    description: scene.scene_point ?? scene.visual_summary ?? '',
  }))
}

function mapViralPointCards(dto: BenchmarkAnalysisResponseDto): ViralPointCard[] {
  const scenes = dto.normalized_analysis_tabs?.structure?.scenes ?? []

  return scenes
    .filter((scene) => scene.why_it_works)
    .map((scene) => ({
      title: translateSceneRole(scene.scene_role),
      summary: scene.why_it_works!,
    }))
}

function mapEditingPoints(dto: BenchmarkAnalysisResponseDto): VideoStructureAnalysis['editingPoints'] {
  const directions = dto.normalized_analysis_tabs?.structure?.editingDirections ?? []

  if (directions.length === 0) return undefined

  return directions.map((direction) => ({
    label: direction.title,
    description: direction.summary,
  }))
}

function mapCtaStrategy(dto: BenchmarkAnalysisResponseDto): VideoStructureAnalysis['ctaStrategy'] {
  const ctaStrategy = dto.normalized_analysis_tabs?.structure?.ctaStrategy

  if (!ctaStrategy) return undefined

  return [
    {
      label: '전략',
      description: ctaStrategy,
    },
  ]
}

function mapVideoStructureAnalysis(dto: BenchmarkAnalysisResponseDto): VideoStructureAnalysis {
  const structure = dto.normalized_analysis_tabs?.structure

  return {
    overview:
      dto.benchmarkProfile?.profile_summary ??
      dto.persuasionStructureSummary ??
      '',
    targetAudienceDescription:
      structure?.targetAudience ??
      dto.targetAudienceGuess ??
      dto.benchmarkProfile?.target_audience_guess ??
      '',
    targetAudienceAttributes: structure?.targetAudienceKeywords ?? [],
    storyStructure: mapStoryStructure(dto),
    viralPointCards: mapViralPointCards(dto),
    directorComment: structure?.directorComment ?? structure?.director_comment,
    editingPoints: mapEditingPoints(dto),
    trendContextDescription: structure?.trendContext,
    ctaStrategy: mapCtaStrategy(dto),
  }
}

export function mapBenchmarkAnalysisToVideoAnalysis(
  dto: BenchmarkAnalysisResponseDto
): VideoAnalysis {
  return {
    thumbnail: mapThumbnailAnalysis(dto),
    hook: mapHookAnalysis(dto),
    structure: mapVideoStructureAnalysis(dto),
  }
}

export function mapBenchmarkAnalysisResult(
  dto: BenchmarkAnalysisResponseDto
): VideoAnalysisResult {
  return {
    videoAnalysis: mapBenchmarkAnalysisToVideoAnalysis(dto),
    videoSrc: dto.normalized_analysis_tabs?.source?.video?.public_url ?? '',
    referenceUrl: dto.normalized_analysis_tabs?.source?.metadata?.source_url ?? '',
  }
}

export function mapBenchmarkAnalysisPollingState(
  dto: BenchmarkAnalysisResponseDto
): AnalysisPollingState {
  return {
    submissionStatus: dto.submissionStatus,
    analysisStatus: dto.analysisStatus ?? null,
    projectStatus: dto.projectStatus ?? null,
    currentStep: dto.currentStep ?? null,
    readyForCategorySelection: dto.readyForCategorySelection ?? false,
    errorMessage: normalizeFailureMessage(firstNonEmptyMessage(
      dto.failure?.userMessage,
      dto.failure?.summary,
      dto.failure?.message,
      dto.lastErrorMessage
    )),
    hasResult: hasAnalysisContent(dto),
    progress: mapAnalysisProgress(dto),
  }
}

export function mapBenchmarkAnalysisSnapshot(
  dto: BenchmarkAnalysisResponseDto
): AnalysisSnapshot {
  const hasContent = hasAnalysisContent(dto)

  return {
    polling: mapBenchmarkAnalysisPollingState(dto),
    result: hasContent
      ? mapBenchmarkAnalysisResult(dto)
      : null,
  }
}
