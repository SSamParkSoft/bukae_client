/** Korean compact counts retain real zero; callers omit only nullish metrics. */
export function formatSourceMetric(value: number): string {
  if (value < 10_000) return value.toLocaleString('ko-KR')
  const unit = value >= 100_000_000 ? 100_000_000 : 10_000
  return `${(Math.floor(value / unit * 10) / 10).toLocaleString('ko-KR')}${unit === 10_000 ? '만' : '억'}`
}

/** Use one explicit timezone so collection provenance is stable across devices. */
export function formatSourceCollectionTime(value: string | null | undefined): string | null {
  if (!value || Number.isNaN(Date.parse(value))) return null
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === name)?.value
  return `${part('month')}.${part('day')} ${part('hour')}:${part('minute')} 수집 (KST)`
}
