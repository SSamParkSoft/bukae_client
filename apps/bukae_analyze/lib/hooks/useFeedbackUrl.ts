'use client'

import { useMemo } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/store/useAuthStore'
import { buildFeedbackUrl } from '@/lib/utils/feedbackUrl'

interface FeedbackUrlUser {
  name?: string | null
  email?: string | null
}

interface FeedbackUrlOptions {
  projectId?: string | null
  user?: FeedbackUrlUser | null
}

export function useFeedbackUrl({
  projectId,
  user,
}: FeedbackUrlOptions = {}): string | null {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()
  const authUser = useAuthStore((state) => state.user)
  const resolvedProjectId = projectId ?? searchParams.get('projectId')
  const resolvedUserName = user?.name ?? authUser?.name
  const resolvedUserEmail = user?.email ?? authUser?.email

  return useMemo(
    () =>
      buildFeedbackUrl(
        {
          formUrl: process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL,
          currentPageEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_CURRENT_PAGE_ENTRY_ID,
          projectIdEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_PROJECT_ID_ENTRY_ID,
          userNameEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_NAME_ENTRY_ID,
          userEmailEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_EMAIL_ENTRY_ID,
        },
        {
          pathname,
          search: queryString,
          projectId: resolvedProjectId,
          userName: resolvedUserName,
          userEmail: resolvedUserEmail,
        }
      ),
    [pathname, queryString, resolvedProjectId, resolvedUserEmail, resolvedUserName]
  )
}
