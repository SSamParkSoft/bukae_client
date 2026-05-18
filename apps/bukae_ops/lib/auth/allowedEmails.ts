export function getAllowedOpsEmails(): string[] {
  return (process.env.OPS_ALLOWED_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export function isAllowedOpsEmail(email: string | null | undefined): boolean {
  if (!email) return false

  return getAllowedOpsEmails().includes(email.trim().toLowerCase())
}
