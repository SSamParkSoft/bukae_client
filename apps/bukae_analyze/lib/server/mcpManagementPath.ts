/** Match encoded and dot-segment aliases before the legacy proxy builds an upstream URL. */
export function isMcpManagementPath(segments: string[]): boolean {
  let path = segments.join('/')
  for (let count = 0; count < 4; count += 1) {
    try {
      const decoded = decodeURIComponent(path)
      if (decoded === path) break
      path = decoded
    } catch { break }
  }
  // Normalize path separators/matrix parameters as an upstream router could.
  const canonical = path.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/;[^/]*/g, '').replace(/^\/+/, '')
  const normalized = new URL(`https://bff.invalid/api/v1/${canonical}`).pathname
  return /^\/api\/v1\/me\/mcp-connections(?:\/|$)/.test(normalized)
}
