import { redirect } from 'next/navigation'

export default async function MyPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const { page } = await searchParams
  const suffix = /^\d+$/.test(page ?? '') && Number(page) > 1 ? `?page=${page}` : ''
  redirect(`/projects${suffix}`)
}
