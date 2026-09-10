import Image from 'next/image'

export function AnalyzeHomeHeroCopy() {
  return (
    <div data-home-logo className="flex items-center justify-center gap-[0.24em] px-6 text-[clamp(48px,16vw,72px)] sm:text-[clamp(72px,8.75vw,120px)]">
      <Image
        data-home-symbol
        priority
        src="/bukae_favicon_light.svg"
        alt=""
        aria-hidden
        width={160}
        height={160}
        className="h-[1.25em] w-auto shrink-0"
      />
      <h1
        data-home-wordmark
        data-testid="bukae-hero-wordmark"
        className="font-extralight leading-none tracking-[-0.04em] text-white"
      >
        bukae
      </h1>
    </div>
  )
}
