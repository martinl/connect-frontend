<script setup lang="ts">
import { Button } from '@/components/ui/button'
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
    <p class="font-mono text-sm text-muted-foreground">404</p>
    <h1 class="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
    <p class="mt-1 text-sm text-muted-foreground">
      The requested route does not exist.
    </p>
    <Button as-child class="mt-6">
      <RouterLink to="/">Go to overview</RouterLink>
    </Button>
  </div>
</template>
