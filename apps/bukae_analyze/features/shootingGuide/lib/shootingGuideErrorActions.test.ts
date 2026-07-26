import { describe, expect, it, vi } from 'vitest'
import { getShootingGuideErrorActions } from './shootingGuideErrorActions'

describe('getShootingGuideErrorActions', () => {
  it('returns the project history route for expired projects', () => {
    expect(getShootingGuideErrorActions({
      kind: 'project_expired',
      context: 'generation_bootstrap',
      status: 410,
      title: '프로젝트가 만료되었습니다',
      message: '보관기간이 만료되어 삭제된 프로젝트입니다.',
    }, vi.fn())).toEqual([
      { label: '프로젝트 목록으로', href: '/projects?notice=project-expired' },
    ])
  })
})
