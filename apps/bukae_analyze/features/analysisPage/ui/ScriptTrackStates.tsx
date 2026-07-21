export function ScriptTrackUnavailableView({ reason }: { reason?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/40">
      <p className="font-16-md">스크립트 데이터를 사용할 수 없습니다</p>
      {reason ? <p className="font-14-rg">{reason}</p> : null}
    </div>
  )
}

export function ScriptTrackTabLoading() {
  return (
    <div className="flex flex-col gap-3 px-6 py-5">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="flex flex-col gap-2 border-b border-white/10 pb-5">
          <div className="h-5 w-28 animate-pulse rounded-full bg-white/10" />
          <div className="h-4 w-full animate-pulse rounded bg-white/10" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-white/10" />
        </div>
      ))}
    </div>
  )
}

export function ScriptTrackTabError() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/40">
      <p className="font-16-md">스크립트를 불러오지 못했습니다</p>
      <p className="font-14-rg">잠시 후 다시 시도해 주세요</p>
    </div>
  )
}
