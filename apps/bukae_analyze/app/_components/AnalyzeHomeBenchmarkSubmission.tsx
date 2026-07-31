import Link from 'next/link'

export function AnalyzeHomeBenchmarkSubmission() {
  return (
    <Link
      href="/reference"
      className="block rounded-2xl border border-highlight/40 bg-highlight/10 px-5 py-4 text-center font-14-bd text-highlight transition-colors hover:bg-highlight/20"
    >
      레퍼런스 인텔리전스로 분석 시작하기
    </Link>
  )
}
