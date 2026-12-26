import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { apiBaseUrl, apiClient } from '@/api/client'
import { looksLikeJwt } from '@/lib/validation'

const SESSION_KEY_TOKEN = 'connect.auth.token'
const SESSION_KEY_OAUTH_STATE = 'connect.auth.oauth_state'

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
  const token = ref<string | null>(readStoredToken())
  const isAuthenticated = computed(() => Boolean(token.value))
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
    writeStoredToken(null)
    queryClient.clear()
  }

  /** Build GitHub OAuth URL via backend redirect endpoint with a CSPRNG state nonce. */
  function startOAuthLogin(): void {
    const nonceBytes = new Uint8Array(16)
    window.crypto.getRandomValues(nonceBytes)
    const state = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, '0')).join('')
    try {
      window.sessionStorage.setItem(SESSION_KEY_OAUTH_STATE, state)
    } catch {
      // Ignore storage errors
    }
    const url = new URL('/v2/auth/h/redirect', apiBaseUrl)
    url.searchParams.set('state', state)
    window.location.assign(url.toString())
  }

  function consumeOAuthState(): string | null {
    try {
      const value = window.sessionStorage.getItem(SESSION_KEY_OAUTH_STATE)
      window.sessionStorage.removeItem(SESSION_KEY_OAUTH_STATE)
      return value
    } catch {
      return null
    }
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
      queryClient.clear()
    } catch (err) {
      setToken(previous)
      throw err instanceof Error ? err : new Error('Failed to verify token.')
    }
  }

  async function logout(): Promise<void> {
    try {
      if (token.value) {
        await apiClient.POST('/auth/logout')
      }
    } catch {
      // SEC-ASVS-3.3: Always clear local session even if logout API fails
    } finally {
      clearSession()
    }
  }

  return {
    token,
    isAuthenticated,
    setToken,
    clearSession,
    startOAuthLogin,
    consumeOAuthState,
    verifyAndStoreJwt,
    logout,
  }
})
