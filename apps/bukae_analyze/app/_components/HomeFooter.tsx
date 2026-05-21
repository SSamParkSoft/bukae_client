export function HomeFooter() {
  return (
    <footer className="relative z-10 w-full shrink-0 px-8 pb-8 pt-6">
      <div className="flex items-center justify-between">
        <span className="font-14-rg text-white/70">© 2026 contentruck(콘텐트럭). All rights reserved.</span>
        <div className="flex items-center gap-5">
          <a
            href="https://bukae.notion.site"
            target="_blank"
            rel="noopener noreferrer"
            className="font-14-rg text-white/70 transition-colors hover:text-white"
          >
            이용약관
          </a>
          <a
            href="https://bukae.notion.site"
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
