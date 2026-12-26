import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema'
import { getRuntimeConfig } from '@/lib/runtime-config'
import { resolveApiBaseUrl } from '@/lib/validation'

export const apiBaseUrl = resolveApiBaseUrl(
  getRuntimeConfig().apiBaseUrl,
  import.meta.env.DEV,
)

let getTokenFn: () => string | null = () => null
let onUnauthorizedFn: () => void = () => {}

export function configureApiAuth(options: {
  getToken: () => string | null
  onUnauthorized: () => void
}): void {
  getTokenFn = options.getToken
  onUnauthorizedFn = options.onUnauthorized
}

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const token = getTokenFn()
    if (token) {
      request.headers.set('Authorization', `JWT ${token}`)
    }
    return request
  },
  async onResponse({ response, request }) {
    if (response.status === 401 && !request.url.endsWith('/v1/me')) {
      onUnauthorizedFn()
    }
    return response
  },
}

export const apiClient = createClient<paths>({
  baseUrl: apiBaseUrl,
  credentials: 'include',
})

apiClient.use(authMiddleware)
