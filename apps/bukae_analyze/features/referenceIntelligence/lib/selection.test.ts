import { describe, expect, it } from 'vitest'
import { getSelectionLimit, isValidCommonSelection, toggleSelection } from './selection'

describe('reference common selection', () => {
  it('requires exactly two references for Beta and two to five for Pro', () => {
    expect(getSelectionLimit('BETA')).toEqual({ min: 2, max: 2 })
    expect(getSelectionLimit('PRO')).toEqual({ min: 2, max: 5 })
    expect(isValidCommonSelection(1, 'PRO')).toBe(false)
    expect(isValidCommonSelection(2, 'BETA')).toBe(true)
    expect(isValidCommonSelection(3, 'BETA')).toBe(false)
    expect(isValidCommonSelection(5, 'PRO')).toBe(true)
    expect(isValidCommonSelection(6, 'PRO')).toBe(false)
  })

  it('does not allow a sixth Pro reference or a third Beta reference', () => {
    expect(toggleSelection(['a', 'b'], 'c', 'BETA')).toEqual(['a', 'b'])
    expect(toggleSelection(['a', 'b', 'c', 'd', 'e'], 'f', 'PRO')).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})
