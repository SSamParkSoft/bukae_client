import { describe, expect, it } from 'vitest'
import { sampleCardJourney } from './cardJourney'

const points = [
  { x: 900, y: 200, scale: 0.6 },
  { x: 550, y: 1200, scale: 1.2 },
  { x: 220, y: 2200, scale: 1.2 },
]

describe('sampleCardJourney', () => {
  it('lands exactly on each anchor with its intended scale and rotation', () => {
    points.forEach((point, index) => {
      expect(sampleCardJourney(points, index)).toEqual({
        ...point,
        rotation: index === 0 ? 5 : 0,
      })
    })
  })

  it('moves both axes together with only a small bow from the direct route', () => {
    for (const progress of [0.25, 0.5, 0.75, 1.25, 1.5, 1.75]) {
      const leg = Math.floor(progress)
      const t = progress - leg
      const value = sampleCardJourney(points, progress)
      const directX = points[leg].x + (points[leg + 1].x - points[leg].x) * t
      expect(value.x - directX).toBeGreaterThan(0)
      expect(value.x - directX).toBeLessThanOrEqual(72)
      expect(value.y).toBeGreaterThan(points[leg].y)
      expect(value.y).toBeLessThan(points[leg + 1].y)
    }
  })

  it('uses the same coordinates when scrolling back and clamps the endpoints', () => {
    const forward = [0, 0.5, 1, 1.5, 2].map(p => sampleCardJourney(points, p))
    const backward = [2, 1.5, 1, 0.5, 0].map(p => sampleCardJourney(points, p))
    expect(backward.reverse()).toEqual(forward)
    expect(sampleCardJourney(points, -1)).toEqual(forward[0])
    expect(sampleCardJourney(points, 3)).toEqual(forward[4])
  })
})
