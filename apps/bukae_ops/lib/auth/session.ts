import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual } from 'crypto'
import { isAllowedOpsEmail } from './allowedEmails'

const OPS_SESSION_COOKIE = 'bukae_ops_session'
const SESSION_TTL_SECONDS = 60 * 60 * 8

export interface OpsSession {
  user: {
    email: string
  }
  expiresAt: number
}

function requireAuthSecret(): string {
  const secret = process.env.AUTH_SECRET
  if (!secret) {
    throw new Error('AUTH_SECRET environment variable is required')
  }

  return secret
}

function toBase64Url(value: string): string {
  return Buffer.from(value).toString('base64url')
}

function fromBase64Url(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8')
}

function signPayload(payload: string): string {
  return createHmac('sha256', requireAuthSecret())
    .update(payload)
    .digest('base64url')
}

function verifySignature(payload: string, signature: string): boolean {
  const expected = signPayload(payload)
  const expectedBuffer = Buffer.from(expected)
  const actualBuffer = Buffer.from(signature)

  if (expectedBuffer.length !== actualBuffer.length) return false

  return timingSafeEqual(expectedBuffer, actualBuffer)
}

function parseSessionCookie(value: string | undefined): OpsSession | null {
  if (!value) return null

  const [payload, signature] = value.split('.')
  if (!payload || !signature || !verifySignature(payload, signature)) return null

  try {
    const parsed = JSON.parse(fromBase64Url(payload)) as Partial<OpsSession>
    const email = parsed.user?.email
    const expiresAt = parsed.expiresAt

    if (!email || typeof expiresAt !== 'number') return null
    if (expiresAt <= Date.now()) return null

    return {
      user: { email },
      expiresAt,
    }
  } catch {
    return null
  }
}

export async function getOpsSession(): Promise<OpsSession | null> {
  const cookieStore = await cookies()
  return parseSessionCookie(cookieStore.get(OPS_SESSION_COOKIE)?.value)
}

export async function createOpsSession(email: string) {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000
  const payload = toBase64Url(JSON.stringify({
    user: { email },
    expiresAt,
  }))
  const signature = signPayload(payload)
  const cookieStore = await cookies()

  cookieStore.set(OPS_SESSION_COOKIE, `${payload}.${signature}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export async function clearOpsSession() {
  const cookieStore = await cookies()
  cookieStore.delete(OPS_SESSION_COOKIE)
}

export async function requireOpsSession(): Promise<OpsSession> {
  const session = await getOpsSession()

  if (!session?.user.email) {
    redirect('/login')
  }

  if (!isAllowedOpsEmail(session.user.email)) {
    redirect('/unauthorized')
  }

  return session
}
