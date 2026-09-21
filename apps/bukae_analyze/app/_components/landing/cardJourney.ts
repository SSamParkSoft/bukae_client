interface CardPoint {
  x: number
  y: number
  scale: number
}

export function sampleCardJourney(points: CardPoint[], progress: number) {
  const position = Math.max(0, Math.min(2, progress))
  const leg = position < 1 ? 0 : 1
  const t = position - leg
  const start = points[leg]
  const end = points[leg + 1]
  // A small bow between anchors replaces the detour to the screen edge.
  const bend = Math.min(72, Math.abs(end.y - start.y) * 0.08)

  return {
    x: start.x + (end.x - start.x) * t + 4 * t * (1 - t) * bend,
    y: start.y + (end.y - start.y) * t,
    scale: start.scale + (end.scale - start.scale) * t,
    rotation: leg === 0 ? 5 * (1 - t) : 0,
  }
}
