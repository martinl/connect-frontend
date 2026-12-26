import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { sanitizeRedirectPath } from '@/lib/validation'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/auth/callback',
      name: 'auth-callback',
      component: () => import('@/views/AuthCallbackView.vue'),
      meta: { public: true },
    },
    {
      path: '/',
      component: () => import('@/components/AppShell.vue'),
      children: [
        {
          path: '',
          name: 'dashboard',
          component: () => import('@/views/DashboardView.vue'),
        },
        {
          path: 'devices/:dongleId',
          name: 'device-dashboard',
          component: () => import('@/views/DashboardView.vue'),
        },
        {
          path: 'devices/:dongleId/routes',
          name: 'device-routes',
          component: () => import('@/views/RoutesView.vue'),
        },
        {
          path: 'devices/:dongleId/routes/:routeId',
          name: 'route-detail',
          component: () => import('@/views/RouteDetailView.vue'),
        },
        {
          path: 'devices/:dongleId/routes/:routeId/qlog',
          name: 'route-qlog',
          component: () => import('@/views/QlogView.vue'),
        },
        {
          path: 'devices/:dongleId/logs',
          name: 'device-logs',
          component: () => import('@/views/LogsView.vue'),
        },
        {
          path: 'devices/:dongleId/athena',
          name: 'device-athena',
          component: () => import('@/views/AthenaView.vue'),
        },
        {
          path: 'devices/:dongleId/manage',
          name: 'device-manage',
          component: () => import('@/views/DeviceManageView.vue'),
        },
        {
          path: 'devices/:dongleId/navigation',
          name: 'device-navigation',
          component: () => import('@/views/NavigationView.vue'),
        },
        {
          path: 'admin',
          name: 'admin',
          component: () => import('@/views/AdminView.vue'),
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/views/SettingsView.vue'),
        },
        {
          path: 'jwt',
          name: 'jwt',
          component: () => import('@/views/JwtView.vue'),
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { public: true },
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.sessionChecked) {
    await auth.checkSession()
  }
  if (to.meta.public) {
    if (to.name === 'login' && auth.isAuthenticated) {
      return sanitizeRedirectPath(to.query.redirect, '/')
    }
    return true
  }
  if (!auth.isAuthenticated) {
    const redirect = sanitizeRedirectPath(to.fullPath, '/')
    return { name: 'login', query: redirect !== '/' ? { redirect } : undefined }
  }
  return true
})

export default router
