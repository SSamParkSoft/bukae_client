export function SceneTranscriptUnavailableView({ reason }: { reason?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/40">
      <p className="font-16-md">자막 데이터를 사용할 수 없습니다</p>
      {reason && <p className="font-14-rg">{reason}</p>}
    </div>
  )
}

export function SceneTranscriptTabLoading() {
  return (
    <div className="flex flex-col gap-3 px-6 py-5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-7 w-7 rounded bg-white/10 animate-pulse" />
            <div className="h-5 w-24 rounded-full bg-white/10 animate-pulse" />
          </div>
          <div className="h-4 w-full rounded bg-white/10 animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-white/10 animate-pulse" />
        </div>
      ))}
    </div>
  )
}

export function SceneTranscriptTabError() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/40">
      <p className="font-16-md">자막을 불러오지 못했습니다</p>
      <p className="font-14-rg">잠시 후 다시 시도해 주세요</p>
    </div>
  )
}
