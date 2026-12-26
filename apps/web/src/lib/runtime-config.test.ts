import { afterEach, describe, expect, it } from 'vitest'
import { getRuntimeConfig } from './runtime-config'

describe('getRuntimeConfig', () => {
  afterEach(() => {
    delete window.__CONNECT_CONFIG__
  })

  it('returns defaults when no runtime config is set', () => {
    const cfg = getRuntimeConfig()
    expect(cfg.apiBaseUrl).toBe('https://api-test.muuga.casa')
    expect(cfg.athenaEndpoint).toBe('https://api-test.muuga.casa')
    expect(cfg.mapStyleDarkUrl).toContain('openfreemap.org/styles/dark')
    expect(cfg.mapStyleLightUrl).toContain('openfreemap.org/styles/positron')
  })

  it('prefers window.__CONNECT_CONFIG__ overrides', () => {
    window.__CONNECT_CONFIG__ = {
      apiBaseUrl: 'https://api.example.com',
      athenaEndpoint: 'https://athena.example.com',
      mapStyleDarkUrl: 'https://maps.example.com/dark.json',
      mapStyleLightUrl: 'https://maps.example.com/light.json',
    }
    const cfg = getRuntimeConfig()
    expect(cfg.apiBaseUrl).toBe('https://api.example.com')
    expect(cfg.athenaEndpoint).toBe('https://athena.example.com')
    expect(cfg.mapStyleDarkUrl).toBe('https://maps.example.com/dark.json')
    expect(cfg.mapStyleLightUrl).toBe('https://maps.example.com/light.json')
  })
})
