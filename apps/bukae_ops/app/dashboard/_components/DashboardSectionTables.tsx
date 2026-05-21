import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import type {
  OpsDeployHealthViewModel,
  OpsErrorPriorityViewModel,
  OpsEventGroupViewModel,
  OpsFlowDropoffStepViewModel,
  OpsLatestSentryIssueViewModel,
  OpsProgressViewModel,
  OpsSentryIssueViewModel,
  OpsUnknownErrorViewModel,
  OpsUserProjectViewModel,
  OpsUserSummaryViewModel,
  OpsUxBlockerViewModel,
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
          {rows.map((row) => {
            const stageHref = `/dashboard/flow-dropoff/detail?flow=${encodeURIComponent(row.flow)}&step=${encodeURIComponent(row.step)}`
            const errorHref = `/dashboard/errors/${encodeURIComponent(row.code)}`
            return (
              <tr key={row.key} className="transition hover:bg-white/5">
                <td className="px-5 py-3 font-mono text-xs">
                  <Link href={errorHref} className="text-sky-300 hover:underline">{row.code}</Link>
                </td>
                <td className="px-5 py-3 text-white/75">{row.label}</td>
                <td className="px-5 py-3">
                  <Link href={stageHref} className="block text-white hover:underline">{row.flow}</Link>
                  <Link href={stageHref} className="block text-xs text-white/45 hover:underline">{row.step}</Link>
                </td>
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
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function FlowDropoffTable({ rows }: { rows: OpsFlowDropoffStepViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">이탈률 데이터가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
        <table className="w-full min-w-[1440px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">flow / step</th>
            <th className="px-5 py-3 font-medium">도달</th>
            <th className="px-5 py-3 font-medium">전체 대비</th>
            <th className="px-5 py-3 font-medium">viewed</th>
            <th className="px-5 py-3 font-medium">started</th>
            <th className="px-5 py-3 font-medium">succeeded</th>
            <th className="px-5 py-3 font-medium">failed</th>
            <th className="px-5 py-3 font-medium">blocked</th>
            <th className="px-5 py-3 font-medium">abandoned</th>
            <th className="px-5 py-3 font-medium">미완료</th>
            <th className="px-5 py-3 font-medium">성공률</th>
            <th className="px-5 py-3 font-medium">실패율</th>
            <th className="px-5 py-3 font-medium">이탈률</th>
            <th className="px-5 py-3 font-medium">이전 단계 대비 이탈</th>
            <th className="px-5 py-3 font-medium">실패 top 3</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => (
            <tr key={row.key} className="transition hover:bg-white/5">
              <td className="px-5 py-3">
                <Link href={row.href} className="block">
                  <p className="font-medium text-white">{row.flowLabel}</p>
                  <p className="mt-1 text-xs text-white/45">{row.stepLabel}</p>
                </Link>
              </td>
              <td className="px-5 py-3 text-white/75"><Link href={row.href} className="block">{row.reached}</Link></td>
              <td className="px-5 py-3 text-white/55"><Link href={row.href} className="block">{row.reachRate}%</Link></td>
              <td className="px-5 py-3 text-white/55"><Link href={row.href} className="block">{row.viewed}</Link></td>
              <td className="px-5 py-3 text-white/65"><Link href={row.href} className="block">{row.started}</Link></td>
              <td className="px-5 py-3 text-emerald-200"><Link href={row.href} className="block">{row.succeeded}</Link></td>
              <td className="px-5 py-3 text-red-200"><Link href={row.href} className="block">{row.failed}</Link></td>
              <td className="px-5 py-3 text-amber-200"><Link href={row.href} className="block">{row.blocked}</Link></td>
              <td className="px-5 py-3 text-violet-200"><Link href={row.href} className="block">{row.abandoned}</Link></td>
              <td className="px-5 py-3 text-sky-200"><Link href={row.href} className="block">{row.incomplete}</Link></td>
              <td className="px-5 py-3 text-white/65"><Link href={row.href} className="block">{row.successRate}%</Link></td>
              <td className="px-5 py-3 text-white/65"><Link href={row.href} className="block">{row.failureRate}%</Link></td>
              <td className="px-5 py-3 text-white/65"><Link href={row.href} className="block">{row.abandonedRate}%</Link></td>
              <td className="px-5 py-3 text-white/65">
                <Link href={row.href} className="block">
                  {row.dropoffFromPreviousRate === null || row.dropoffFromPrevious === null
                    ? '-'
                    : `${row.dropoffFromPrevious}개 (${row.dropoffFromPreviousRate}%)`}
                </Link>
              </td>
              <td className="px-5 py-3">
                <Link href={row.href} className="block">
                  {row.topFailures.length === 0 ? (
                    <span className="text-white/35">-</span>
                  ) : (
                    <div className="flex max-w-[360px] flex-wrap gap-1">
                      {row.topFailures.map((failure) => (
                        <span
                          key={`${row.key}:${failure.code}`}
                          className="rounded border border-red-400/30 bg-red-400/10 px-2 py-1 text-xs text-red-200"
                        >
                          {failure.label} ({failure.code}) · {failure.count}
                        </span>
                      ))}
                    </div>
                  )}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function UxBlockerTable({ rows }: { rows: OpsUxBlockerViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">UX blocker 후보가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">유형</th>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">프로젝트 ID</th>
            <th className="px-5 py-3 font-medium">flow / step</th>
            <th className="px-5 py-3 font-medium">근거</th>
            <th className="px-5 py-3 font-medium">대표 문제</th>
            <th className="px-5 py-3 font-medium">최근 발생</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => (
            <tr key={row.key} className="transition hover:bg-white/5">
              <td className="px-5 py-3">
                <a href={row.href} className="block">
                  <span className={row.severity === 'error' ? 'text-red-200' : 'text-amber-200'}>
                    {row.typeLabel}
                  </span>
                </a>
              </td>
              <td className="px-5 py-3 text-white/65">
                <a href={row.href} className="block">{row.userEmail ?? '-'}</a>
              </td>
              <td className="px-5 py-3 font-mono text-xs text-white">
                <a href={row.href} className="block">{row.projectId ?? '-'}</a>
              </td>
              <td className="px-5 py-3">
                <a href={row.href} className="block">
                  <span className="text-white">{row.flowLabel}</span>
                  <span className="mt-1 block text-xs text-white/45">{row.stepLabel}</span>
                </a>
              </td>
              <td className="px-5 py-3 text-white/65">
                <a href={row.href} className="block">{row.evidenceCount}</a>
              </td>
              <td className="px-5 py-3 text-white/65">
                <a href={row.href} className="block">{row.representativeIssue}</a>
              </td>
              <td className="px-5 py-3 text-white/50">
                <a href={row.href} className="block">{row.lastSeenLabel}</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function UnknownErrorTable({ rows }: { rows: OpsUnknownErrorViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">미분류 오류가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">raw code</th>
            <th className="px-5 py-3 font-medium">raw message</th>
            <th className="px-5 py-3 font-medium">flow / step</th>
            <th className="px-5 py-3 font-medium">count</th>
            <th className="px-5 py-3 font-medium">users</th>
            <th className="px-5 py-3 font-medium">projects</th>
            <th className="px-5 py-3 font-medium">최근 발생</th>
            <th className="px-5 py-3 font-medium">추천 분류</th>
            <th className="px-5 py-3 font-medium">Sentry</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => {
            const stageHref = `/dashboard/flow-dropoff/detail?flow=${encodeURIComponent(row.flow)}&step=${encodeURIComponent(row.step)}`
            return (
            <tr key={row.key} className="transition hover:bg-white/5">
              <td className="px-5 py-3 font-mono text-xs text-white">{row.rawCode}</td>
              <td className="px-5 py-3 text-white/75">{row.rawMessage}</td>
              <td className="px-5 py-3">
                <Link href={stageHref} className="block text-white hover:underline">{row.flowLabel}</Link>
                <Link href={stageHref} className="block text-xs text-white/45 hover:underline">{row.stepLabel}</Link>
              </td>
              <td className="px-5 py-3 text-white/65">{row.count}</td>
              <td className="px-5 py-3 text-white/65">{row.affectedUsers}</td>
              <td className="px-5 py-3 text-white/65">{row.affectedProjects}</td>
              <td className="px-5 py-3 text-white/50">{row.latestSeenLabel}</td>
              <td className="px-5 py-3 text-amber-200">{row.suggestedCategory}</td>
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
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function SentryIssueTable({ rows }: { rows: OpsSentryIssueViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">Sentry issue 데이터가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">issue</th>
            <th className="px-5 py-3 font-medium">flow / step</th>
            <th className="px-5 py-3 font-medium">users</th>
            <th className="px-5 py-3 font-medium">count</th>
            <th className="px-5 py-3 font-medium">first seen</th>
            <th className="px-5 py-3 font-medium">last seen</th>
            <th className="px-5 py-3 font-medium">status</th>
            <th className="px-5 py-3 font-medium">release</th>
            <th className="px-5 py-3 font-medium">Sentry</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => (
            <tr key={row.issueId} className="transition hover:bg-white/5">
              <td className="px-5 py-3">
                <Link href={row.href} className="block">
                  <span className="block font-mono text-xs text-white/50">{row.issueId}</span>
                  <span className="mt-1 block max-w-md truncate text-white">{row.title}</span>
                </Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={row.href} className="block">
                  <span className="block text-white">{row.flowLabel}</span>
                  <span className="mt-1 block text-xs text-white/45">{row.stepLabel}</span>
                </Link>
              </td>
              <td className="px-5 py-3 text-white/65">{row.affectedUsers}</td>
              <td className="px-5 py-3 text-white/65">{row.count}</td>
              <td className="px-5 py-3 text-white/50">{row.firstSeenLabel}</td>
              <td className="px-5 py-3 text-white/65">{row.lastSeenLabel}</td>
              <td className="px-5 py-3 text-white/65">{row.status}</td>
              <td className="px-5 py-3 font-mono text-xs text-white/50">{row.release ?? '-'}</td>
              <td className="px-5 py-3 text-white/65">
                {row.permalink ? (
                  <a
                    href={row.permalink}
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

export function LatestSentryIssueList({ rows }: { rows: OpsLatestSentryIssueViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">최근 Sentry 이슈가 없습니다.</p>
  }

  return (
    <div className="divide-y divide-white/10">
      {rows.map((row) => {
        const levelClass = row.level === 'fatal' || row.level === 'error'
          ? 'border-red-400/30 bg-red-400/10 text-red-200'
          : row.level === 'warning'
            ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
            : 'border-white/10 bg-white/6 text-white/65'

        return (
          <div key={row.eventId} className="grid gap-3 px-5 py-4 text-sm lg:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded border px-2 py-1 text-xs font-medium ${levelClass}`}>
                  {row.level ?? 'unknown'}
                </span>
                <Link href={row.eventHref} className="min-w-0 truncate font-medium text-white hover:underline">
                  {row.title}
                </Link>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/45">
                <span>{row.lastSeenLabel}</span>
                <span>{row.flowLabel} / {row.stepLabel}</span>
                <span className="font-mono">{row.path ?? '-'}</span>
                <span className="font-mono">{row.projectId ?? '-'}</span>
                <span>{row.userEmail ?? '-'}</span>
              </div>
            </div>
            <div className="flex items-center gap-3 lg:justify-end">
              <Link href={row.href} className="text-sm font-medium text-sky-300 hover:text-sky-100">
                이슈 보기
              </Link>
              {row.permalink ? (
                <a
                  href={row.permalink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-white/60 hover:text-white"
                >
                  Sentry
                  <ExternalLink className="size-3" />
                </a>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function DeployHealthPanel({ value }: { value: OpsDeployHealthViewModel | null }) {
  if (!value) {
    return <p className="px-5 py-8 text-sm text-white/50">Vercel 배포 연동 후 표시됩니다.</p>
  }

  return (
    <div className="divide-y divide-white/10">
      <div className="grid gap-px bg-white/10 md:grid-cols-2 xl:grid-cols-4">
        {[
          ['deployment / release', value.release],
          ['branch', value.branch],
          ['deployed at', value.deployedAtLabel],
          ['window', value.windowLabel],
          ['error before', value.errorCountBefore],
          ['error after', value.errorCountAfter],
          ['new issue', value.newIssueCount],
          ['deployment link', value.deploymentUrl ? 'open' : '-'],
        ].map(([label, item]) => (
          <div key={label} className="min-h-20 bg-[#10161d] p-5">
            <p className="text-sm text-white/50">{label}</p>
            {label === 'deployment link' && value.deploymentUrl ? (
              <a
                href={value.deploymentUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-sky-300 hover:text-sky-100"
              >
                Vercel
                <ExternalLink className="size-3" />
              </a>
            ) : (
              <p className="mt-2 break-all text-sm font-semibold tracking-normal text-white">{item}</p>
            )}
          </div>
        ))}
      </div>
      <div className="p-5">
        <p className="text-sm font-medium text-white">실패 flow top 3</p>
        {value.failedFlows.length > 0 ? (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {value.failedFlows.map((flow) => (
              <div key={flow.flow} className="rounded-md border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-white/55">{flow.flowLabel}</p>
                <p className="mt-2 text-xl font-semibold tracking-normal text-white">{flow.count}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-white/50">배포 후 실패 flow가 없습니다.</p>
        )}
      </div>
    </div>
  )
}

export function UserSummaryTable({ rows }: { rows: OpsUserSummaryViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">사용자 데이터가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">구분</th>
            <th className="px-5 py-3 font-medium">프로젝트</th>
            <th className="px-5 py-3 font-medium">성공</th>
            <th className="px-5 py-3 font-medium">실패</th>
            <th className="px-5 py-3 font-medium">마지막 활동</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => (
            <tr key={row.userEmail} className="transition hover:bg-white/4">
              <td className="px-5 py-3 font-medium text-white">
                <Link href={row.href} className="hover:underline">{row.userEmail}</Link>
              </td>
              <td className="px-5 py-3">
                <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${row.isNewToday ? 'bg-sky-400/20 text-sky-300' : 'bg-white/10 text-white/50'}`}>
                  {row.isNewToday ? '신규' : '기존'}
                </span>
              </td>
              <td className="px-5 py-3 text-white/70">{row.totalProjects}</td>
              <td className="px-5 py-3 text-emerald-300">{row.succeededProjects}</td>
              <td className="px-5 py-3 text-red-300">{row.failedProjects > 0 ? row.failedProjects : '-'}</td>
              <td className="px-5 py-3 text-white/50">{row.lastActiveAtLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function UserProjectTable({ rows }: { rows: OpsUserProjectViewModel[] }) {
  if (rows.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">프로젝트 데이터가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">프로젝트 ID</th>
            <th className="px-5 py-3 font-medium">상태</th>
            <th className="px-5 py-3 font-medium">현재 단계</th>
            <th className="px-5 py-3 font-medium">진행</th>
            <th className="px-5 py-3 font-medium">실패 횟수</th>
            <th className="px-5 py-3 font-medium">대표 오류</th>
            <th className="px-5 py-3 font-medium">최초 생성</th>
            <th className="px-5 py-3 font-medium">마지막 활동</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map((row) => {
            const statusLabel = row.hasSucceeded ? '완료' : row.hasFailed ? '실패' : '진행중'
            const statusClass = row.hasSucceeded
              ? 'bg-emerald-400/20 text-emerald-300'
              : row.hasFailed
                ? 'bg-red-400/20 text-red-300'
                : 'bg-amber-400/20 text-amber-300'

            return (
              <tr key={row.projectId} className="transition hover:bg-white/4">
                <td className="px-5 py-3 font-medium text-white">
                  <Link href={row.href} className="hover:underline">{row.projectId}</Link>
                </td>
                <td className="px-5 py-3">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${statusClass}`}>
                    {statusLabel}
                  </span>
                </td>
                <td className="px-5 py-3 text-white/70">{row.currentStage}</td>
                <td className="px-5 py-3">
                  <div className="flex min-w-28 items-center gap-1">
                    {row.progress.map((item) => (
                      <span
                        key={item.flow}
                        title={item.label}
                        className={`block h-2 flex-1 rounded-full ${item.failed ? 'bg-red-500' : item.succeeded ? 'bg-emerald-500' : item.reached ? 'bg-amber-400' : 'bg-white/15'}`}
                      />
                    ))}
                  </div>
                </td>
                <td className="px-5 py-3 text-white/70">{row.failedCount > 0 ? row.failedCount : '-'}</td>
                <td className="px-5 py-3 text-white/50">{row.representativeIssue}</td>
                <td className="px-5 py-3 text-white/50">{row.firstSeenAtLabel}</td>
                <td className="px-5 py-3 text-white/50">{row.lastActiveAtLabel}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
