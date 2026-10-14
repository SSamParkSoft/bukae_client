'use client'

import { useLayoutEffect, useRef, useState } from 'react'

type Point = { x: number; y: number }

type Geometry = {
  width: number
  height: number
  source: Point
  targets: Point[]
}

const sameGeometry = (left: Geometry | null, right: Geometry) =>
  left?.width === right.width &&
  left.height === right.height &&
  left.source.x === right.source.x &&
  left.source.y === right.source.y &&
  left.targets.length === right.targets.length &&
  left.targets.every(
    (point, index) =>
      point.x === right.targets[index].x && point.y === right.targets[index].y,
  )

const connectionPath = (source: Point, target: Point) => {
  const span = target.x - source.x
  return `M ${source.x} ${source.y} C ${source.x + span * 0.42} ${source.y}, ${target.x - span * 0.3} ${target.y}, ${target.x} ${target.y}`
}

export function AnalysisConnections() {
  const svgRef = useRef<SVGSVGElement>(null)
  const [geometry, setGeometry] = useState<Geometry | null>(null)

  useLayoutEffect(() => {
    const svg = svgRef.current
    const layout = svg?.closest<HTMLElement>('.analysis-layout')
    const anchor = layout?.querySelector<HTMLElement>('.analysis-anchor')
    const rows = layout
      ? Array.from(layout.querySelectorAll<HTMLElement>('.analysis-row'))
      : []

    if (!layout || !anchor || rows.length === 0) return

    let alive = true
    let frame = 0

    const measure = () => {
      frame = 0
      if (!alive) return

      const layoutRect = layout.getBoundingClientRect()
      const anchorRect = anchor.getBoundingClientRect()
      const next: Geometry = {
        width: layoutRect.width,
        height: layoutRect.height,
        source: {
          x: anchorRect.right - layoutRect.left,
          y: anchorRect.top + anchorRect.height / 2 - layoutRect.top,
        },
        targets: rows.map((row) => {
          const rect = row.getBoundingClientRect()
          return {
            x: rect.left - layoutRect.left,
            y: rect.top + rect.height / 2 - layoutRect.top,
          }
        }),
      }

      setGeometry((current) => (sameGeometry(current, next) ? current : next))
    }

    const scheduleMeasure = () => {
      if (!alive || frame) return
      frame = requestAnimationFrame(measure)
    }

    scheduleMeasure()
    void document.fonts?.ready.then(scheduleMeasure)

    const observer = new ResizeObserver(scheduleMeasure)
    observer.observe(layout)
    observer.observe(anchor)
    rows.forEach((row) => observer.observe(row))

    return () => {
      alive = false
      if (frame) cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  return (
    <svg
      ref={svgRef}
      className="analysis-wire"
      viewBox={geometry ? `0 0 ${geometry.width} ${geometry.height}` : undefined}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {geometry?.targets.map((target, index) => (
        <path
          key={index}
          className="analysis-connection-path"
          pathLength={1}
          d={connectionPath(geometry.source, target)}
        />
      ))}
      {geometry && (
        <>
          <circle
            className="analysis-connection-node"
            cx={geometry.source.x}
            cy={geometry.source.y}
            r="2.5"
          />
          {geometry.targets.map((target, index) => (
            <circle
              key={index}
              className="analysis-connection-node"
              cx={target.x}
              cy={target.y}
              r="2.5"
            />
          ))}
        </>
      )}
    </svg>
  )
}
