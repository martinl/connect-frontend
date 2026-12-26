<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Github, KeyRound } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/auth'
import { sanitizeRedirectPath } from '@/lib/validation'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// FR-AUTH-06: strictly gated to dev / explicit opt-in flag
const allowDevJwt = import.meta.env.DEV || import.meta.env.VITE_ALLOW_DEV_JWT === 'true'

const jwtInput = ref('')
const errorMsg = ref('')
const verifying = ref(false)

function handleGitHubSignIn() {
  const returnTo = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  auth.startOAuthLogin(returnTo)
}

async function handleDevJwtSubmit() {
  errorMsg.value = ''
  verifying.value = true
  try {
    await auth.verifyAndStoreJwt(jwtInput.value)
    jwtInput.value = ''
    router.replace(sanitizeRedirectPath(route.query.redirect, '/'))
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Unable to sign in with token.'
  } finally {
    verifying.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-background p-4">
    <Card class="w-full max-w-md">
      <CardHeader class="text-center">
        <div class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground text-lg font-bold">
          c
        </div>
        <CardTitle class="text-2xl tracking-tight">connect</CardTitle>
        <CardDescription>
          Sign in to manage your openpilot devices and drives.
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-6">
        <Button class="w-full" size="lg" @click="handleGitHubSignIn">
          <Github class="h-4 w-4" />
          <span>Continue with GitHub</span>
        </Button>

        <template v-if="allowDevJwt">
          <div class="relative">
            <div class="absolute inset-0 flex items-center">
              <span class="w-full border-t" />
            </div>
            <div class="relative flex justify-center text-xs uppercase">
              <span class="bg-card px-2 text-muted-foreground">Dev JWT login</span>
            </div>
          </div>

          <form class="space-y-3" @submit.prevent="handleDevJwtSubmit">
            <div class="space-y-1.5">
              <Label for="dev-jwt">Session JWT</Label>
              <Input
                id="dev-jwt"
                v-model="jwtInput"
                type="password"
                autocomplete="off"
                placeholder="Paste JWT from connect.example.com/jwt"
                class="font-mono text-xs"
              />
            </div>
            <p v-if="errorMsg" class="text-xs text-destructive">
              {{ errorMsg }}
            </p>
            <Button
              type="submit"
              variant="secondary"
              class="w-full"
              :disabled="verifying || !jwtInput.trim()"
            >
              <KeyRound class="h-4 w-4" />
              <span>{{ verifying ? 'Verifying…' : 'Sign in with JWT' }}</span>
            </Button>
          </form>
        </template>
      </CardContent>
    </Card>
  </div>
</template>
