import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveProjectPlatformType } from './projectPlatform'

const mocks = vi.hoisted(() => ({
  getProjectPollingState: vi.fn(),
  getStoredProjectPlatformType: vi.fn(),
  storeProjectPlatformType: vi.fn(),
}))

vi.mock('./projects', () => ({
  getProjectPollingState: mocks.getProjectPollingState,
}))

vi.mock('@/lib/storage/generationRequestStorage', () => ({
  getStoredProjectPlatformType: mocks.getStoredProjectPlatformType,
  storeProjectPlatformType: mocks.storeProjectPlatformType,
}))

describe('resolveProjectPlatformType', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getStoredProjectPlatformType.mockReturnValue(null)
  })

  it('returns the cached snapshot without fetching project detail', async () => {
    mocks.getStoredProjectPlatformType.mockReturnValue('TIKTOK')

    await expect(resolveProjectPlatformType('project-a')).resolves.toBe('TIKTOK')

    expect(mocks.getProjectPollingState).not.toHaveBeenCalled()
    expect(mocks.storeProjectPlatformType).not.toHaveBeenCalled()
  })

  it('hydrates the cache from project detail on a cache miss', async () => {
    mocks.getProjectPollingState.mockResolvedValue({ platformType: 'INSTAGRAM' })

    await expect(resolveProjectPlatformType('project-a')).resolves.toBe('INSTAGRAM')

    expect(mocks.getProjectPollingState).toHaveBeenCalledTimes(1)
    expect(mocks.getProjectPollingState).toHaveBeenCalledWith('project-a')
    expect(mocks.storeProjectPlatformType).toHaveBeenCalledWith('project-a', 'INSTAGRAM')
  })

  it('blocks without inference when the server snapshot is null', async () => {
    mocks.getProjectPollingState.mockResolvedValue({ platformType: null })

    await expect(resolveProjectPlatformType('project-a'))
      .rejects.toThrow('생성 플랫폼 정보가 없습니다.')

    expect(mocks.getProjectPollingState).toHaveBeenCalledTimes(1)
    expect(mocks.storeProjectPlatformType).toHaveBeenCalledWith('project-a', null)
  })
})
