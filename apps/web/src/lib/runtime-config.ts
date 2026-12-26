export interface ConnectRuntimeConfig {
  apiBaseUrl?: string
  athenaEndpoint?: string
  mapStyleDarkUrl?: string
  mapStyleLightUrl?: string
}

declare global {
  interface Window {
    __CONNECT_CONFIG__?: ConnectRuntimeConfig
  }
}

export interface ResolvedRuntimeConfig {
  apiBaseUrl: string
  athenaEndpoint: string
  mapStyleDarkUrl: string
  mapStyleLightUrl: string
}

const DEFAULT_API_BASE_URL = 'https://api-test.muuga.casa'
const DEFAULT_MAP_STYLE_DARK_URL = 'https://tiles.openfreemap.org/styles/dark'
const DEFAULT_MAP_STYLE_LIGHT_URL = 'https://tiles.openfreemap.org/styles/positron'

function readWindowConfig(): ConnectRuntimeConfig {
  if (typeof window === 'undefined') return {}
  return window.__CONNECT_CONFIG__ ?? {}
}

export function getRuntimeConfig(): ResolvedRuntimeConfig {
  const runtime = readWindowConfig()
  const apiBaseUrl =
    runtime.apiBaseUrl?.trim() ||
    import.meta.env.VITE_API_BASE_URL?.trim() ||
    DEFAULT_API_BASE_URL
  return {
    apiBaseUrl,
    athenaEndpoint:
      runtime.athenaEndpoint?.trim() ||
      import.meta.env.VITE_ATHENA_ENDPOINT?.trim() ||
      apiBaseUrl,
    mapStyleDarkUrl:
      runtime.mapStyleDarkUrl?.trim() ||
      import.meta.env.VITE_MAP_STYLE_DARK_URL?.trim() ||
      DEFAULT_MAP_STYLE_DARK_URL,
    mapStyleLightUrl:
      runtime.mapStyleLightUrl?.trim() ||
      import.meta.env.VITE_MAP_STYLE_LIGHT_URL?.trim() ||
      DEFAULT_MAP_STYLE_LIGHT_URL,
  }
}
