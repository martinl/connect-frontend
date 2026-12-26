<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const errorMessage = ref<string | null>(null)

onMounted(async () => {
  const code = typeof route.query.code === 'string' ? route.query.code : ''
  const returnedState = typeof route.query.state === 'string' ? route.query.state : ''

  // SEC-ASVS-2.2: Immediately strip OAuth code/state from the browser URL
  window.history.replaceState({}, document.title, window.location.pathname)

  if (!code) {
    errorMessage.value = 'Missing authorization code from OAuth callback.'
    return
  }

  const expectedState = auth.consumeOAuthState()
  if (expectedState && returnedState && expectedState !== returnedState) {
    errorMessage.value = 'OAuth state mismatch. Please try signing in again.'
    return
  }

  try {
    const { data, error } = await apiClient.GET('/v2/auth', {
      params: { query: { code, provider: 'github' } } as never,
    })
    if (error || !data?.access_token) {
      errorMessage.value = 'Could not complete sign-in. Please try again.'
      return
    }
    auth.setToken(data.access_token)
    router.replace('/')
  } catch {
    errorMessage.value = 'Network error while exchanging authorization code.'
  }
})
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-background p-4">
    <Card class="w-full max-w-md text-center">
      <CardHeader>
        <CardTitle>{{ errorMessage ? 'Sign-in failed' : 'Signing in…' }}</CardTitle>
        <CardDescription>
          {{ errorMessage || 'Exchanging authorization code for a session.' }}
        </CardDescription>
      </CardHeader>
      <CardContent v-if="errorMessage">
        <Button as-child>
          <RouterLink to="/login">Back to sign in</RouterLink>
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
