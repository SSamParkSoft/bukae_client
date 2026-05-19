import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import type {
  OpsErrorPriorityViewModel,
  OpsEventGroupViewModel,
  OpsProgressViewModel,
} from '@/lib/ops/dashboardViewModel'

export function EventGroupTable({ groups }: { groups: OpsEventGroupViewModel[] }) {
  if (groups.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">최근 이벤트가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">최근 시간</th>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">프로젝트 ID</th>
            <th className="px-5 py-3 font-medium">현재 단계</th>
            <th className="px-5 py-3 font-medium">최근 상태</th>
            <th className="px-5 py-3 font-medium">로그</th>
            <th className="px-5 py-3 font-medium">실패</th>
            <th className="px-5 py-3 font-medium">대표 문제</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {groups.map((group) => (
            <tr key={group.key} className="transition hover:bg-white/5">
              <td className="whitespace-nowrap px-5 py-3 text-white/50">
                <Link href={group.href} className="block">{group.latestCreatedAtLabel}</Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={group.href} className="block">{group.userEmail ?? '-'}</Link>
              </td>
              <td className="px-5 py-3 font-mono text-xs text-white">
                <Link href={group.href} className="block">{group.projectId ?? '-'}</Link>
              </td>
              <td className="px-5 py-3 text-white/75">
                <Link href={group.href} className="block">{group.currentStage}</Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={group.href} className="block">{group.statusLabel}</Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={group.href} className="block">{group.eventCount}</Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={group.href} className="block">{group.failedCount}</Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={group.href} className="block">{group.representativeIssue}</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ProgressDots({ row }: { row: OpsProgressViewModel }) {
  return (
    <div className="flex min-w-40 items-center gap-1">
      {row.progress.map((item) => {
        const className = item.failed
          ? 'bg-red-500'
          : item.succeeded
            ? 'bg-emerald-500'
            : item.reached
              ? 'bg-amber-400'
              : 'bg-white/15'

        return (
          <span
            key={item.flow}
            title={item.label}
            className={`block h-2 flex-1 rounded-full ${className}`}
          />
        )
      })}
    </div>
  )
}

export function ProgressTable({ rows }: { rows: OpsProgressViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">진행 상황 데이터가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">프로젝트 ID</th>
            <th className="px-5 py-3 font-medium">현재 단계</th>
            <th className="px-5 py-3 font-medium">마지막 성공</th>
            <th className="px-5 py-3 font-medium">마지막 실패</th>
            <th className="px-5 py-3 font-medium">progress</th>
            <th className="px-5 py-3 font-medium">대표 실패 원인</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => (
            <tr key={row.key} className="transition hover:bg-white/5">
              <td className="px-5 py-3 text-white/65">{row.userEmail ?? '-'}</td>
              <td className="px-5 py-3 font-mono text-xs text-white">{row.projectId ?? '-'}</td>
              <td className="px-5 py-3 text-white">{row.currentStage}</td>
              <td className="px-5 py-3 text-white/65">{row.lastSucceededStage}</td>
              <td className="px-5 py-3 text-white/65">{row.lastFailedStage}</td>
              <td className="px-5 py-3"><ProgressDots row={row} /></td>
              <td className="px-5 py-3 text-white/65">{row.representativeIssue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ErrorPriorityTable({ rows }: { rows: OpsErrorPriorityViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">우선순위로 볼 에러가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">에러 코드</th>
            <th className="px-5 py-3 font-medium">표시 문구</th>
            <th className="px-5 py-3 font-medium">flow / step</th>
            <th className="px-5 py-3 font-medium">횟수</th>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">프로젝트</th>
            <th className="px-5 py-3 font-medium">최근 발생</th>
            <th className="px-5 py-3 font-medium">Sentry</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => (
            <tr key={row.key} className="transition hover:bg-white/5">
              <td className="px-5 py-3 font-mono text-xs text-white">{row.code}</td>
              <td className="px-5 py-3 text-white/75">{row.label}</td>
              <td className="px-5 py-3 text-white/65">{row.flow} / {row.step}</td>
              <td className="px-5 py-3 text-white/65">{row.count}</td>
              <td className="px-5 py-3 text-white/65">{row.affectedUsers}</td>
              <td className="px-5 py-3 text-white/65">{row.affectedProjects}</td>
              <td className="px-5 py-3 text-white/65">{row.latestSeenLabel}</td>
              <td className="px-5 py-3 text-white/65">
                {row.sentryPermalink ? (
                  <a
                    href={row.sentryPermalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-100"
                  >
                    issue
                    <ExternalLink className="size-3" />
                  </a>
                ) : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
