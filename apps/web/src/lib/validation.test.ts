import { describe, expect, it } from 'vitest'
import {
  isAthenaOfflineQueued,
  isSafeHttpUrl,
  isValidDongleId,
  isValidEmail,
  isValidLatLng,
  looksLikeJwt,
  resolveApiBaseUrl,
  sanitizeRedirectPath,
} from './validation'

describe('sanitizeRedirectPath', () => {
  it('allows relative same-origin paths', () => {
    expect(sanitizeRedirectPath('/devices/1a2b3c4d5e6f7a8b?t=12')).toBe('/devices/1a2b3c4d5e6f7a8b?t=12')
    expect(sanitizeRedirectPath('/settings')).toBe('/settings')
  })

  it('rejects open redirects and malformed values', () => {
    expect(sanitizeRedirectPath('//evil.com')).toBe('/')
    expect(sanitizeRedirectPath('https://evil.com/phish')).toBe('/')
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/')
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/')
    expect(sanitizeRedirectPath(undefined)).toBe('/')
  })
})

describe('isSafeHttpUrl', () => {
  it('allows https always and http only when enabled', () => {
    expect(isSafeHttpUrl('https://api.example.com')).toBe(true)
    expect(isSafeHttpUrl('http://localhost:8000', false)).toBe(false)
    expect(isSafeHttpUrl('http://localhost:8000', true)).toBe(true)
    expect(isSafeHttpUrl('javascript:alert(1)', true)).toBe(false)
    expect(isSafeHttpUrl('data:text/html,hi', true)).toBe(false)
  })
})

describe('resolveApiBaseUrl', () => {
  it('defaults to api-test and strips trailing slashes', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBe('https://api.example.com')
    expect(resolveApiBaseUrl('https://api.example.com///', false)).toBe('https://api.example.com')
  })

  it('throws on http in production', () => {
    expect(() => resolveApiBaseUrl('http://api.example.com', false)).toThrow()
    expect(resolveApiBaseUrl('http://localhost:8000', true)).toBe('http://localhost:8000')
  })
})

describe('isValidDongleId', () => {
  it('validates 16-char alphanumeric dongle IDs', () => {
    expect(isValidDongleId('1a2b3c4d5e6f7a8b')).toBe(true)
    expect(isValidDongleId('short')).toBe(false)
    expect(isValidDongleId('1a2b3c4d5e6f7a8!')).toBe(false)
  })
})

describe('looksLikeJwt', () => {
  it('checks three base64url segments', () => {
    expect(looksLikeJwt('aaa.bbb.ccc')).toBe(true)
    expect(looksLikeJwt('not-a-jwt')).toBe(false)
    expect(looksLikeJwt('')).toBe(false)
  })
})

describe('isValidEmail', () => {
  it('validates basic email shape', () => {
    expect(isValidEmail('driver@example.com')).toBe(true)
    expect(isValidEmail('not-an-email')).toBe(false)
  })
})

describe('isAthenaOfflineQueued', () => {
  it('detects Athena offline sentinel string', () => {
    expect(isAthenaOfflineQueued('Device offline, message queued')).toBe(true)
    expect(isAthenaOfflineQueued({ ok: true })).toBe(false)
  })
})

describe('isValidLatLng', () => {
  it('validates coordinate bounds', () => {
    expect(isValidLatLng(59.437, 24.7536)).toBe(true)
    expect(isValidLatLng(-90, -180)).toBe(true)
    expect(isValidLatLng(91, 0)).toBe(false)
    expect(isValidLatLng(0, 181)).toBe(false)
    expect(isValidLatLng(Number.NaN, 0)).toBe(false)
  })
})
