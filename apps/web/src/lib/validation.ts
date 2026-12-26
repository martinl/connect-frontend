/**
 * Security & input validation helpers (OWASP ASVS Level 1).
 */

const DONGLE_ID_RE = /^[a-zA-Z0-9]{16}$/
const JWT_SHAPE_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * SEC-ASVS-12.1: Validate post-login redirect targets to prevent open redirects.
 * Only permits same-origin relative paths starting with a single '/'.
 */
export function sanitizeRedirectPath(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback
  if (trimmed.includes('\\')) return fallback
  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost') return fallback
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

/**
 * SEC-ASVS-5.2: Allowlist dynamic URLs against https: (and http: only in dev).
 */
export function isSafeHttpUrl(raw: string, allowHttp = false): boolean {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'https:') return true
    if (allowHttp && parsed.protocol === 'http:') return true
    return false
  } catch {
    return false
  }
}

/**
 * SEC-ASVS-9.1: Resolve and validate API base URL.
 * Defaults to https://api.example.com.
 */
export function resolveApiBaseUrl(raw: string | undefined, isDev: boolean): string {
  const value = (raw?.trim() || 'https://api.example.com').replace(/\/+$/, '')
  if (!isSafeHttpUrl(value, isDev)) {
    throw new Error('VITE_API_BASE_URL must use https:// in production builds.')
  }
  return value
}

export function isValidDongleId(value: string): boolean {
  return DONGLE_ID_RE.test(value)
}

export function looksLikeJwt(value: string): boolean {
  return JWT_SHAPE_RE.test(value.trim())
}

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim())
}

export function isAthenaOfflineQueued(result: unknown): boolean {
  return result === 'Device offline, message queued'
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}
