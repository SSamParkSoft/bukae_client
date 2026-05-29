import { MousePointer2 } from 'lucide-react'

export function ReferenceTemplateDragGuideHint() {
  return (
    <div className="group absolute right-6 top-20 z-30 hidden lg:block">
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/8 px-4 py-2 font-14-md text-white/70 transition-colors hover:border-highlight/45 hover:bg-highlight/10 hover:text-highlight"
      >
        <MousePointer2 className="size-4" strokeWidth={1.8} aria-hidden />
        드래그 기능 알아보기
      </button>
      <div className="pointer-events-none absolute right-0 top-full z-40 mt-3 w-[340px] translate-y-1 rounded-lg border border-white/12 bg-[#15181d]/96 p-4 opacity-0 shadow-[0_18px_52px_rgba(0,0,0,0.48)] backdrop-blur transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
        <video
          className="aspect-video w-full rounded-md border border-white/10 bg-black/30 object-cover"
          src="/example.webm"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
        <p className="mt-3 font-14-rg leading-5 text-white/62">
          오른쪽 자막에서 바꾸고 싶은 문장을 드래그해보세요!
        </p>
      </div>
    </div>
  )
}
