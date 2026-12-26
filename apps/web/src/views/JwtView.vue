<script setup lang="ts">
import { ref } from 'vue'
import { AlertTriangle, Check, Copy, KeyRound } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { apiClient } from '@/api/client'

const mintedJwt = ref<string | null>(null)
const loading = ref(false)
const copied = ref(false)
const errorMsg = ref('')

async function mintJwt() {
  loading.value = true
  errorMsg.value = ''
  copied.value = false
  try {
    const { data, error } = await apiClient.GET('/v1/me/jwt')
    if (error || !data?.jwt) {
      errorMsg.value = 'Unable to mint a new JWT.'
      return
    }
    mintedJwt.value = data.jwt
  } catch {
    errorMsg.value = 'Network error while requesting a new JWT.'
  } finally {
    loading.value = false
  }
}

async function copyJwt() {
  if (!mintedJwt.value) return
  try {
    await navigator.clipboard.writeText(mintedJwt.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    errorMsg.value = 'Could not copy to clipboard.'
  }
}
</script>

<template>
  <div class="max-w-2xl space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">API JWT</h1>
      <p class="text-sm text-muted-foreground">
        Mint a fresh 24-hour JWT for CLI scripts or local development.
      </p>
    </div>

    <Card class="border-amber-500/40 bg-amber-500/5">
      <CardHeader class="flex flex-row items-start gap-3 space-y-0">
        <AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
        <div class="space-y-1">
          <CardTitle class="text-base">Keep this token secret</CardTitle>
          <CardDescription>
            Anyone with this JWT has full access to your account and devices until it expires. Never commit it to git or share it publicly.
          </CardDescription>
        </div>
      </CardHeader>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="text-base">Generate Token</CardTitle>
        <CardDescription>
          Click below to request a fresh session JWT from <code class="font-mono text-xs">GET /v1/me/jwt</code>.
        </CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <Button :disabled="loading" @click="mintJwt">
          <KeyRound class="h-4 w-4" />
          <span>{{ loading ? 'Generating…' : 'Generate 24h JWT' }}</span>
        </Button>

        <p v-if="errorMsg" class="text-sm text-destructive">
          {{ errorMsg }}
        </p>

        <div v-if="mintedJwt" class="space-y-3">
          <div class="rounded-md border bg-muted/50 p-3 font-mono text-xs break-all select-all">
            {{ mintedJwt }}
          </div>
          <Button variant="secondary" @click="copyJwt">
            <Check v-if="copied" class="h-4 w-4" />
            <Copy v-else class="h-4 w-4" />
            <span>{{ copied ? 'Copied' : 'Copy JWT' }}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
