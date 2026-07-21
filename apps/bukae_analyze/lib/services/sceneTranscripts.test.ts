import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))

import { getSceneTranscripts } from './sceneTranscripts'

describe('getSceneTranscripts', () => {
  beforeEach(() => apiFetch.mockReset())

  it('parses a nullable legacy script track version as unavailable', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      projectId: 'legacy-project',
      available: true,
      scriptTracksVersion: null,
      scenes: [{ sceneNumber: 1, spokenTranscript: 'legacy text' }],
    }), { status: 200 }))

    await expect(getSceneTranscripts('legacy-project')).resolves.toMatchObject({
      available: false,
      scriptTracks: undefined,
    })
  })
})
