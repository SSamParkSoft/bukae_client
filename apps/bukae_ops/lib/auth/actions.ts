import 'server-only'

import { redirect } from 'next/navigation'
import { getSupabaseAuthClient } from '@/lib/supabase/auth'
import { isAllowedOpsEmail } from './allowedEmails'
import { clearOpsSession, createOpsSession } from './session'

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export async function signInWithPassword(formData: FormData) {
  'use server'

  const email = getFormString(formData, 'email').toLowerCase()
  const password = getFormString(formData, 'password')

  if (!email || !password) {
    redirect('/login?error=missing_credentials')
  }

  if (!isAllowedOpsEmail(email)) {
    redirect('/login?error=unauthorized')
  }

  const { data, error } = await getSupabaseAuthClient().auth.signInWithPassword({
    email,
    password,
  })

  if (error || !data.user?.email) {
    redirect('/login?error=invalid_credentials')
  }

  if (!isAllowedOpsEmail(data.user.email)) {
    redirect('/login?error=unauthorized')
  }

  await createOpsSession(data.user.email)
  redirect('/dashboard')
}

export async function signOutOps() {
  'use server'

  await clearOpsSession()
  redirect('/login')
}
