const TERMS_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d75678028bd59fb0f236574a1?source=copy_link'

const PRIVACY_POLICY_URL =
  'https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d7567805ca152d081a9561699?source=copy_link'

export function HomeFooter() {
  return (
    <footer className="relative z-10 w-full shrink-0 px-5 pb-8 pt-6 sm:px-8">
      <div className="flex flex-col gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <span className="font-14-rg break-keep text-white/70">© 2026 contentruck(콘텐트럭). All rights reserved.</span>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:justify-end">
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
        </div>
      </div>
    </footer>
  )
}
