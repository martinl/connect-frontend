import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { UnitSystem } from '@/lib/format'
import { getRuntimeConfig } from '@/lib/runtime-config'

export type ThemeMode = 'dark' | 'light'

const STORAGE_KEY_UNITS = 'connect.pref.units'
const STORAGE_KEY_THEME = 'connect.pref.theme'

function readStoredUnits(): UnitSystem {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY_UNITS)
    return val === 'imperial' ? 'imperial' : 'metric'
  } catch {
    return 'metric'
  }
}

function readStoredTheme(): ThemeMode {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY_THEME)
    return val === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyThemeClass(theme: ThemeMode): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
}

export const usePreferencesStore = defineStore('preferences', () => {
  const units = ref<UnitSystem>(readStoredUnits())
  const theme = ref<ThemeMode>(readStoredTheme())

  const isDark = computed(() => theme.value === 'dark')

  const mapStyleUrl = computed(() => {
    const cfg = getRuntimeConfig()
    return theme.value === 'dark' ? cfg.mapStyleDarkUrl : cfg.mapStyleLightUrl
  })

  function setUnits(next: UnitSystem): void {
    units.value = next
    try {
      window.localStorage.setItem(STORAGE_KEY_UNITS, next)
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function setTheme(next: ThemeMode): void {
    theme.value = next
    applyThemeClass(next)
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, next)
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function toggleTheme(): void {
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  function init(): void {
    applyThemeClass(theme.value)
  }

  return {
    units,
    theme,
    isDark,
    mapStyleUrl,
    setUnits,
    setTheme,
    toggleTheme,
    init,
  }
})
