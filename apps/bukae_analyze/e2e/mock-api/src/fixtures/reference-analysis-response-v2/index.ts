import completed from './completed.json'
import failedExpired from './failed-expired.json'
import invalidLinkage from './invalid-linkage.json'
import legacyV1Unavailable from './legacy-v1-unavailable.json'
import manifest from './manifest.json'
import nonterminal from './nonterminal.json'

export const referenceAnalysisV2Fixtures = {
  completed,
  nonterminal: {
    QUEUED: nonterminal[0],
    METADATA_PENDING: nonterminal[1],
    ANALYZING: nonterminal[2],
    PERSISTING: nonterminal[3],
  },
  failedExpired: {
    FAILED: failedExpired[0],
    EXPIRED: failedExpired[1],
  },
  legacyV1Unavailable: legacyV1Unavailable.public,
  invalidLinkage,
  manifest,
} as const

export type ReferenceAnalysisV2FixtureName = keyof typeof referenceAnalysisV2Fixtures

export { completed, failedExpired, invalidLinkage, legacyV1Unavailable, manifest, nonterminal }
