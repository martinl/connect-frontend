import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePreferencesStore } from './preferences'

describe('preferences store', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.className = ''
    setActivePinia(createPinia())
  })

  it('defaults to metric units and dark theme', () => {
    const prefs = usePreferencesStore()
    prefs.init()
    expect(prefs.units).toBe('metric')
    expect(prefs.theme).toBe('dark')
    expect(prefs.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(prefs.mapStyleUrl).toContain('dark')
  })

  it('persists units and theme changes', () => {
    const prefs = usePreferencesStore()
    prefs.setUnits('imperial')
    prefs.setTheme('light')

    expect(prefs.units).toBe('imperial')
    expect(prefs.theme).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(prefs.mapStyleUrl).toContain('positron')
    expect(window.localStorage.getItem('connect.pref.units')).toBe('imperial')
    expect(window.localStorage.getItem('connect.pref.theme')).toBe('light')
  })
})
