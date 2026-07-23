const TERMS_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d75678028bd59fb0f236574a1?source=copy_link'

const PRIVACY_POLICY_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d7567805ca152d081a9561699?source=copy_link'

const BUSINESS_INFO = [
  { label: '상호', value: '주식회사 콘텐트럭' },
  { label: '대표자', value: '박종인' },
  { label: '사업자등록번호', value: '614-87-03791' },
  { label: '주소', value: '경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동)' },
] as const

export function HomeFooter() {
  return (
    <footer className="relative z-10 w-full shrink-0 px-5 pb-8 pt-6 sm:px-8">
      <div className="mx-auto w-full max-w-[1296px] rounded-2xl border border-white/10 bg-white/5 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.24)] backdrop-glass-soft sm:p-8">
        <div className="flex flex-col gap-6">
          <div>
            <p className="font-14-md text-white/80">© 2026 contentruck(콘텐트럭). All rights reserved.</p>
            <p className="mt-2 font-12-rg text-white/45">사업자 정보</p>
          </div>
          <dl className="grid gap-x-8 gap-y-3 text-left sm:grid-cols-2">
            {BUSINESS_INFO.map(({ label, value }) => (
              <div key={label} className={label === '주소' ? 'sm:col-span-2' : undefined}>
                <dt className="font-12-md text-white/45">{label}</dt>
                <dd className="mt-1 break-keep font-14-rg text-white/75">{value}</dd>
              </div>
            ))}
          </dl>
          <nav aria-label="법적 문서" className="flex flex-wrap gap-x-5 gap-y-2">
          <a
            href={TERMS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-14-rg text-white/70 transition-colors hover:text-white"
          >
            이용약관
          </a>
          <a
            href={PRIVACY_POLICY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-14-rg text-white/70 transition-colors hover:text-white"
          >
            개인정보처리방침
          </a>
          </nav>
        </div>
      </div>
    </footer>
  )
}
