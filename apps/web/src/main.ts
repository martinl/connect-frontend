import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import router from './router'
import { configureApiAuth } from './api/client'
import { useAuthStore } from './stores/auth'
import { usePreferencesStore } from './stores/preferences'
import { sanitizeRedirectPath } from './lib/validation'
import './index.css'

const app = createApp(App)
const pinia = createPinia()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

app.use(pinia)
app.use(VueQueryPlugin, { queryClient })

// Apply persisted theme before first paint (dark by default)
const preferences = usePreferencesStore(pinia)
preferences.init()

const auth = useAuthStore(pinia)
configureApiAuth({
  getToken: () => auth.token,
  onUnauthorized: () => {
    const currentPath = router.currentRoute.value.fullPath
    auth.clearSession()
    if (router.currentRoute.value.name !== 'login') {
      const redirect = sanitizeRedirectPath(currentPath, '/')
      router.replace({ name: 'login', query: redirect !== '/' ? { redirect } : undefined })
    }
  },
})

// Global safety error handler (SEC-ASVS-7.2: avoid logging sensitive data)
app.config.errorHandler = (err) => {
  if (import.meta.env.DEV) {
    console.error('[app error]', err instanceof Error ? err.message : 'Unknown error')
  }
}

app.use(router)
app.mount('#app')
