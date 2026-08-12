import { z } from 'zod'
import {
  LoginTokenResponseSchema,
  TokenResponseSchema,
  type ApiTokenResponse,
  type LoginTokenResponse,
} from '@/lib/types/api/auth'
import { apiFetchWithToken } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'

function resolveAuthEndpoint(path: string): string | null {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL

  if (!apiBaseUrl) return null

  return new URL(path, apiBaseUrl).toString()
}

export async function logout(): Promise<void> {
  const res = await fetch('/api/auth/logout', { method: 'POST' })
  if (!res.ok) throw new Error('로그아웃 실패')
}

export async function loginWithPassword(
  id: string,
  password: string,
): Promise<LoginTokenResponse> {
  const loginEndpoint = resolveAuthEndpoint(API_ENDPOINTS.auth.login)

  if (!loginEndpoint) {
    throw new ApiResponseError('로그인 API 설정이 없습니다.', 500)
  }

  const res = await fetch(loginEndpoint, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, password }),
  })

  if (!res.ok) throw new ApiResponseError('로그인에 실패했습니다.', res.status)
  return LoginTokenResponseSchema.parse(await res.json())
}

export async function logoutWithAccessToken(accessToken: string): Promise<void> {
  const logoutEndpoint = resolveAuthEndpoint(API_ENDPOINTS.auth.logout)

  if (!logoutEndpoint) {
    throw new ApiResponseError('로그아웃 API 설정이 없습니다.', 500)
  }

  const res = await fetch(logoutEndpoint, {
    method: 'POST',
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!res.ok) throw new ApiResponseError('로그아웃에 실패했습니다.', res.status)
}

export async function refreshToken(): Promise<ApiTokenResponse> {
  const refreshEndpoint = resolveAuthEndpoint(API_ENDPOINTS.auth.refresh)

  if (!refreshEndpoint) {
    throw new ApiResponseError('토큰 재발급 API 설정이 없습니다.', 500)
  }

  const res = await fetch(refreshEndpoint, {
    method: 'POST',
    credentials: 'include',
  })
  if (!res.ok) throw new ApiResponseError('토큰 재발급 실패', res.status)
  return TokenResponseSchema.parse(await res.json())
}

const CurrentUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email().nullable().optional(),
  name: z.string().optional().default(''),
  nickname: z.string().optional(),
  profileImageUrl: z.string().nullable().optional(),
})

export interface CurrentUser {
  id: string
  email: string | null
  name: string
  profileImageUrl: string | null
}

export class ApiResponseError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiResponseError'
    this.status = status
  }
}

function mapCurrentUser(data: z.infer<typeof CurrentUserSchema>): CurrentUser {
  return {
    id: data.id,
    email: data.email ?? null,
    name: data.nickname ?? data.name,
    profileImageUrl: data.profileImageUrl ?? null,
  }
}

export async function fetchCurrentUserWithToken(
  accessToken: string
): Promise<CurrentUser> {
  const res = await apiFetchWithToken(accessToken, API_ENDPOINTS.users.me)
  if (!res.ok) throw new ApiResponseError('사용자 정보 조회 실패', res.status)
  return mapCurrentUser(CurrentUserSchema.parse(await res.json()))
}

export async function fetchCurrentUser(accessToken: string): Promise<CurrentUser> {
  return fetchCurrentUserWithToken(accessToken)
}
