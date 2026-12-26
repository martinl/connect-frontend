<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

onMounted(async () => {
  // Strip any leftover query params from the URL
  window.history.replaceState({}, document.title, window.location.pathname)
  const signedIn = await auth.checkSession(true)
  router.replace(signedIn ? '/' : '/login')
})
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-background p-4">
    <Card class="w-full max-w-md text-center">
      <CardHeader>
        <CardTitle>Signing in…</CardTitle>
        <CardDescription>Verifying your session.</CardDescription>
      </CardHeader>
    </Card>
  </div>
</template>
