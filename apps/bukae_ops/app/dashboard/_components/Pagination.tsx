import Link from 'next/link'

const PAGE_SIZE = 20

export function resolvePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value
  const page = Number(raw)

  return Number.isInteger(page) && page > 0 ? page : 1
}

export function paginateItems<T>(items: T[], page: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * PAGE_SIZE

  return {
    currentPage,
    totalPages,
    totalItems: items.length,
    items: items.slice(start, start + PAGE_SIZE),
  }
}

export function PaginationControls({
  basePath,
  currentPage,
  totalPages,
  totalItems,
}: {
  basePath: string
  currentPage: number
  totalPages: number
  totalItems: number
}) {
  const previousPage = Math.max(1, currentPage - 1)
  const nextPage = Math.min(totalPages, currentPage + 1)
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4 text-sm">
      <p className="text-white/50">
        총 {totalItems}개 · {currentPage} / {totalPages} 페이지
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`${basePath}?page=${previousPage}`}
          aria-disabled={currentPage === 1}
          className={`rounded-md border border-white/15 px-3 py-2 font-medium transition ${
            currentPage === 1
              ? 'pointer-events-none text-white/25'
              : 'text-white/70 hover:bg-white/10'
          }`}
        >
          이전
        </Link>
        {pageNumbers.map((page) => (
          <Link
            key={page}
            href={`${basePath}?page=${page}`}
            aria-current={page === currentPage ? 'page' : undefined}
            className={`inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-3 font-medium transition ${
              page === currentPage
                ? 'border-white bg-white text-zinc-950'
                : 'border-white/15 text-white/70 hover:bg-white/10'
            }`}
          >
            {page}
          </Link>
        ))}
        <Link
          href={`${basePath}?page=${nextPage}`}
          aria-disabled={currentPage === totalPages}
          className={`rounded-md border border-white/15 px-3 py-2 font-medium transition ${
            currentPage === totalPages
              ? 'pointer-events-none text-white/25'
              : 'text-white/70 hover:bg-white/10'
          }`}
        >
          다음
        </Link>
      </div>
    </div>
  )
}
