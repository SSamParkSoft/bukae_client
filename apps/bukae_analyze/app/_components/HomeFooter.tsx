const TERMS_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d75678028bd59fb0f236574a1?source=copy_link'

const PRIVACY_POLICY_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d7567805ca152d081a9561699?source=copy_link'

const REFUND_POLICY_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-3a9e1d5d756780e0816fd5d0e2598a5c?source=copy_link'

const EMAIL_ADDRESS = 'ceo@contentruck.co.kr'
const PHONE_NUMBER = '0507-1397-3486'

const BUSINESS_INFO = [
  { label: '상호', value: '주식회사 콘텐트럭' },
  { label: '대표자', value: '박종인' },
  { label: '사업자등록번호', value: '614-87-03791' },
  { label: '통신판매업신고번호', value: '2026-경기안산-1651' },
  { label: '주소', value: '경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동)' },
] as const

export function HomeFooter() {
  return (
    <footer className="relative z-10 mt-32 w-full shrink-0 px-5 pb-8 pt-6 sm:mt-48 sm:px-8">
      <div className="mx-auto w-full max-w-[1296px]">
        <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <dl className="space-y-3 text-left">
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
              {BUSINESS_INFO.slice(0, 2).map(({ label, value }) => (
                <div key={label} className="flex items-baseline gap-2">
                  <dt className="font-12-md text-white/45">{label}</dt>
                  <dd className="break-keep font-14-rg text-white/75">{value}</dd>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
              {BUSINESS_INFO.slice(2, 4).map(({ label, value }) => (
                <div key={label} className="flex items-baseline gap-2">
                  <dt className="font-12-md text-white/45">{label}</dt>
                  <dd className="break-keep font-14-rg text-white/75">{value}</dd>
                </div>
              ))}
            </div>
            {BUSINESS_INFO.slice(4).map(({ label, value }) => (
              <div key={label}>
                <dt className="font-12-md text-white/45">{label}</dt>
                <dd className="mt-1 break-keep font-14-rg text-white/75">{value}</dd>
              </div>
            ))}
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-3">
              <div>
                <dt className="font-12-md text-white/45">이메일</dt>
                <dd className="mt-1 font-14-rg text-white/75">
                  <a
                    className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
                    href={`mailto:${EMAIL_ADDRESS}`}
                  >
                    {EMAIL_ADDRESS}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-12-md text-white/45">연락처</dt>
                <dd className="mt-1 font-14-rg text-white/75">
                  <a
                    className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
                    href={`tel:${PHONE_NUMBER}`}
                  >
                    {PHONE_NUMBER}
                  </a>
                </dd>
              </div>
            </div>
          </dl>
          <nav aria-label="법적 문서" className="flex flex-wrap gap-x-5 gap-y-2 sm:justify-end">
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
            <a
              href={REFUND_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-14-rg text-white/70 transition-colors hover:text-white"
            >
              환불정책
            </a>
          </nav>
        </div>
        <hr className="my-6 border-0 border-t border-white/15" />
        <p className="font-14-md text-white/80">© 2026 contentruck(콘텐트럭). All rights reserved.</p>
      </div>
    </footer>
  )
}
