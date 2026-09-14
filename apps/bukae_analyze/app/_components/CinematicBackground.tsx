import Ferrofluid from './Ferrofluid'

const FERROFLUID_COLORS = ['#ffffff', '#ffffff', '#ffffff']

export function CinematicBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[-2] overflow-hidden" aria-hidden>
      <Ferrofluid
        className="h-full w-full opacity-40 brightness-[0.6]"
        colors={FERROFLUID_COLORS}
        dpr={1}
        speed={0.2}
        scale={1.6}
        turbulence={1}
        fluidity={0.1}
        rimWidth={0.25}
        sharpness={2.0}
        shimmer={1.75}
        glow={1.1}
        flowDirection="down"
        opacity={0.7}
        mouseInteraction
        mouseStrength={1}
        mouseRadius={0.2}
      />
    </div>
  )
}
