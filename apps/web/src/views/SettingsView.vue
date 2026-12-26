<script setup lang="ts">
import { Moon, Ruler, Sun } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { usePreferencesStore } from '@/stores/preferences'

const prefs = usePreferencesStore()
</script>

<template>
  <div class="max-w-2xl space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">Settings</h1>
      <p class="text-sm text-muted-foreground">
        Preferences are stored locally in this browser.
      </p>
    </div>

    <Card>
      <CardHeader>
        <div class="flex items-center gap-2">
          <Ruler class="h-4 w-4 text-muted-foreground" />
          <CardTitle class="text-base">Units</CardTitle>
        </div>
        <CardDescription>
          Choose how distances, speeds, and GPS accuracy are displayed.
        </CardDescription>
      </CardHeader>
      <CardContent class="flex flex-wrap gap-2">
        <Button
          :variant="prefs.units === 'metric' ? 'default' : 'outline'"
          @click="prefs.setUnits('metric')"
        >
          Metric (km, km/h, m)
        </Button>
        <Button
          :variant="prefs.units === 'imperial' ? 'default' : 'outline'"
          @click="prefs.setUnits('imperial')"
        >
          Imperial (mi, mph, ft)
        </Button>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <div class="flex items-center gap-2">
          <Moon v-if="prefs.isDark" class="h-4 w-4 text-muted-foreground" />
          <Sun v-else class="h-4 w-4 text-muted-foreground" />
          <CardTitle class="text-base">Appearance</CardTitle>
        </div>
        <CardDescription>
          Switch between dark (default) and light themes. MapLibre OpenFreeMap styles follow this setting.
        </CardDescription>
      </CardHeader>
      <CardContent class="flex flex-wrap gap-2">
        <Button
          :variant="prefs.theme === 'dark' ? 'default' : 'outline'"
          @click="prefs.setTheme('dark')"
        >
          <Moon class="h-4 w-4" />
          <span>Dark</span>
        </Button>
        <Button
          :variant="prefs.theme === 'light' ? 'default' : 'outline'"
          @click="prefs.setTheme('light')"
        >
          <Sun class="h-4 w-4" />
          <span>Light</span>
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
