<script setup lang="ts">
import { onErrorCaptured, ref } from 'vue'
import { Button } from '@/components/ui/button'

const fatalError = ref<string | null>(null)

onErrorCaptured((err) => {
  fatalError.value = err instanceof Error ? err.message : 'An unexpected error occurred.'
  return false
})

function resetError() {
  fatalError.value = null
  window.location.reload()
}
</script>

<template>
  <div v-if="fatalError" class="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
    <div class="max-w-md space-y-4 rounded-xl border bg-card p-6 text-center">
      <h1 class="text-lg font-semibold">Something went wrong</h1>
      <p class="text-sm text-muted-foreground">
        An unexpected error interrupted this view. Please reload to continue.
      </p>
      <Button @click="resetError">Reload</Button>
    </div>
  </div>
  <RouterView v-else />
</template>
