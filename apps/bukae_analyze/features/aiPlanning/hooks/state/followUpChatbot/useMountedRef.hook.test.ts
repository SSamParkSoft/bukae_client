// @vitest-environment jsdom

import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useMountedRef } from './useMountedRef'

describe('useMountedRef', () => {
  it('tracks mounted state and clears it on unmount', () => {
    const { result, unmount } = renderHook(() => useMountedRef())

    expect(result.current.current).toBe(true)

    unmount()

    expect(result.current.current).toBe(false)
  })
})
