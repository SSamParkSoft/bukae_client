import Link from 'next/link'
import type { OpsTimelineItem } from '@/lib/ops/timeline'

function SourceBadge({ source }: { source: OpsTimelineItem['source'] }) {
  const label = {
    ops: '운영 이벤트',
    vercel: '사용자 행동',
    sentry: 'Sentry',
  }[source]

  const className = {
    ops: 'border-sky-400/30 bg-sky-400/10 text-sky-200',
    vercel: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
    sentry: 'border-red-400/30 bg-red-400/10 text-red-200',
  }[source]

  return (
    <span className={`inline-flex min-w-20 justify-center rounded border px-2 py-1 text-xs font-medium ${className}`}>
      {label}
    </span>
  )
}

function ToneDot({ tone }: { tone: OpsTimelineItem['tone'] }) {
  const className = {
    neutral: 'bg-white/25',
    good: 'bg-emerald-400',
    warn: 'bg-amber-400',
    bad: 'bg-red-400',
  }[tone]

  return <span className={`mt-1 size-2 shrink-0 rounded-full ${className}`} />
}

export function TimelineTable({ items }: { items: OpsTimelineItem[] }) {
  if (items.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">연결된 타임라인 이벤트가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">시간</th>
            <th className="px-5 py-3 font-medium">출처</th>
            <th className="px-5 py-3 font-medium">이벤트</th>
            <th className="px-5 py-3 font-medium">프로젝트</th>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">경로</th>
            <th className="px-5 py-3 font-medium">연결 키</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {items.map((item) => {
            return (
              <tr key={item.id} className="transition hover:bg-white/5">
                <td className="whitespace-nowrap px-5 py-3 text-white/50">{item.occurredAtLabel}</td>
                <td className="px-5 py-3"><SourceBadge source={item.source} /></td>
                <td className="px-5 py-3">
                  <div className="flex gap-2">
                    <ToneDot tone={item.tone} />
                    <div>
                      {item.href ? (
                        <Link href={item.href} className="font-medium text-white hover:underline">
                          {item.title}
                        </Link>
                      ) : (
                        <p className="font-medium text-white">{item.title}</p>
                      )}
                      <p className="mt-1 text-xs text-white/45">{item.description}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3 font-mono text-xs text-white/65">{item.projectId ?? '-'}</td>
                <td className="px-5 py-3 text-white/65">{item.userEmail ?? '-'}</td>
                <td className="px-5 py-3 font-mono text-xs text-white/65">{item.path ?? '-'}</td>
                <td className="max-w-[280px] truncate px-5 py-3 font-mono text-xs text-white/50">
                  {item.actionId ?? '-'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
