import { useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

export function useMeQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['me'],
    enabled: computed(() => auth.isAuthenticated),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/me')
      if (error || !data) throw new Error('Failed to load profile')
      return data
    },
  })
}

export function useDevicesQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['devices'],
    enabled: computed(() => auth.isAuthenticated),
    staleTime: 60 * 1000,
    refetchInterval: () => (document.visibilityState === 'visible' ? 60 * 1000 : false),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/me/devices')
      if (error || !data) throw new Error('Failed to load devices')
      return data
    },
  })
}

export function useDeviceStatsQuery(dongleId: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const resolvedId = computed(() => toValue(dongleId) || '')
  return useQuery({
    queryKey: computed(() => ['device-stats', resolvedId.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(resolvedId.value)),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1.1/devices/{dongleId}/stats', {
        params: { path: { dongleId: resolvedId.value } },
      })
      if (error || !data) throw new Error('Failed to load device stats')
      return data
    },
  })
}
