import { useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

export function useAdminStatsQuery(enabled: MaybeRefOrGetter<boolean>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['admin-stats'],
    enabled: computed(() => auth.isAuthenticated && toValue(enabled)),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/v1/admin/stats')
      if (response.status === 403) throw new Error('Forbidden: superuser access required.')
      if (error || !data) throw new Error('Failed to load admin stats')
      return data as Record<string, unknown>
    },
  })
}

export function useAdminDevicesQuery(enabled: MaybeRefOrGetter<boolean>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['admin-devices'],
    enabled: computed(() => auth.isAuthenticated && toValue(enabled)),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/v1/admin/devices')
      if (response.status === 403) throw new Error('Forbidden: superuser access required.')
      if (error || !data) throw new Error('Failed to load admin devices')
      return data as unknown
    },
  })
}

export function useAdminUsersQuery(enabled: MaybeRefOrGetter<boolean>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['admin-users'],
    enabled: computed(() => auth.isAuthenticated && toValue(enabled)),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/v1/admin/users')
      if (response.status === 403) throw new Error('Forbidden: superuser access required.')
      if (error || !data) throw new Error('Failed to load admin users')
      return data as unknown
    },
  })
}

export function useAdminCloudlogsQuery(enabled: MaybeRefOrGetter<boolean>) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['admin-cloudlogs'],
    enabled: computed(() => auth.isAuthenticated && toValue(enabled)),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/v1/admin/cloudlogs')
      if (response.status === 403) throw new Error('Forbidden: superuser access required.')
      if (error) throw new Error('Failed to load admin cloudlogs')
      return data as unknown
    },
  })
}
