export function CinematicBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[-2] overflow-hidden" aria-hidden>
      <video
        className="h-full w-full object-cover opacity-40 brightness-[0.6]"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
      >
        <source src="/cinematic_background_v2.webm" type="video/webm" />
      </video>
    </div>
  )
}
