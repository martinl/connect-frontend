import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { apiBaseUrl, apiClient } from '@/api/client'
import { looksLikeJwt, sanitizeRedirectPath } from '@/lib/validation'

const SESSION_KEY_TOKEN = 'connect.auth.token'

function readStoredToken(): string | null {
  try {
    const token = window.sessionStorage.getItem(SESSION_KEY_TOKEN)
    return token && looksLikeJwt(token) ? token : null
  } catch {
    return null
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(SESSION_KEY_TOKEN, token)
    } else {
      window.sessionStorage.removeItem(SESSION_KEY_TOKEN)
    }
  } catch {
    // Ignore storage errors
  }
}

export const useAuthStore = defineStore('auth', () => {
  // Optional dev-only pasted JWT fallback; browser sessions use HttpOnly cookies
  const token = ref<string | null>(readStoredToken())
  const sessionActive = ref(false)
  const sessionChecked = ref(false)
  let pendingCheck: Promise<boolean> | null = null

  const isAuthenticated = computed(() => sessionActive.value || Boolean(token.value))
  const queryClient = useQueryClient()

  function setToken(next: string | null): void {
    const cleaned = next?.trim() || null
    if (cleaned && !looksLikeJwt(cleaned)) {
      throw new Error('Invalid token format.')
    }
    token.value = cleaned
    writeStoredToken(cleaned)
  }

  function clearSession(): void {
    token.value = null
    sessionActive.value = false
    writeStoredToken(null)
    queryClient.clear()
  }

  /** Check active HttpOnly cookie session (or dev JWT) once via GET /v1/me. */
  async function checkSession(force = false): Promise<boolean> {
    if (sessionChecked.value && !force) return isAuthenticated.value
    if (pendingCheck && !force) return pendingCheck

    pendingCheck = (async () => {
      try {
        const { data, error } = await apiClient.GET('/v1/me')
        if (!error && data) {
          sessionActive.value = true
          return true
        }
        sessionActive.value = false
        if (token.value) {
          token.value = null
          writeStoredToken(null)
        }
        return false
      } catch {
        sessionActive.value = false
        return false
      } finally {
        sessionChecked.value = true
        pendingCheck = null
      }
    })()

    return pendingCheck
  }

  /** Initiate backend-owned GitHub OAuth + PKCE S256 login flow. */
  function startOAuthLogin(returnTo?: string): void {
    const safeReturnTo = sanitizeRedirectPath(returnTo, '/')
    const url = new URL('/v2/auth/h/login', apiBaseUrl)
    if (safeReturnTo !== '/') {
      url.searchParams.set('return_to', safeReturnTo)
    }
    window.location.assign(url.toString())
  }

  async function verifyAndStoreJwt(candidate: string): Promise<void> {
    const trimmed = candidate.trim()
    if (!looksLikeJwt(trimmed)) {
      throw new Error('Please enter a valid JWT token.')
    }
    const previous = token.value
    setToken(trimmed)
    try {
      const { error } = await apiClient.GET('/v1/me')
      if (error) {
        setToken(previous)
        throw new Error('Token was rejected by the server.')
      }
      sessionActive.value = true
      sessionChecked.value = true
      queryClient.clear()
    } catch (err) {
      setToken(previous)
      throw err instanceof Error ? err : new Error('Failed to verify token.')
    }
  }

  async function logout(): Promise<void> {
    try {
      await apiClient.POST('/auth/logout')
    } catch {
      // SEC-ASVS-3.3: Always clear local session even if logout API fails
    } finally {
      clearSession()
      sessionChecked.value = true
    }
  }

  return {
    token,
    sessionActive,
    sessionChecked,
    isAuthenticated,
    setToken,
    clearSession,
    checkSession,
    startOAuthLogin,
    verifyAndStoreJwt,
    logout,
  }
})
