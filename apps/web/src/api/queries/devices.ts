import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useAuthStore } from '@/stores/auth'

export type Device = components['schemas']['Device']
export type DeviceLocation = components['schemas']['DeviceLocation']

export function useDeviceQuery(dongleId: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId) || '')
  return useQuery({
    queryKey: computed(() => ['device', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1.1/devices/{dongleId}', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load device details')
      return data
    },
  })
}

export function useDeviceLocationQuery(dongleId: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId) || '')
  return useQuery({
    queryKey: computed(() => ['device-location', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 30 * 1000,
    refetchInterval: () => (document.visibilityState === 'visible' ? 60 * 1000 : false),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/location', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load device location')
      if ('error' in data) return null
      if (!Number.isFinite(data.lat) || !Number.isFinite(data.lng)) return null
      return data
    },
  })
}

export function useUpdateDeviceAliasMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dongleId, alias }: { dongleId: string; alias: string }) => {
      const { data, error } = await apiClient.PATCH('/v1.1/devices/{dongleId}', {
        params: { path: { dongleId } },
        body: { alias },
      })
      if (error || !data) throw new Error('Failed to update device alias')
      return data
    },
    onMutate: async ({ dongleId, alias }) => {
      await queryClient.cancelQueries({ queryKey: ['devices'] })
      const previousDevices = queryClient.getQueryData<Device[]>(['devices'])
      if (previousDevices) {
        queryClient.setQueryData<Device[]>(
          ['devices'],
          previousDevices.map((d) => (d.dongle_id === dongleId ? { ...d, alias } : d)),
        )
      }
      return { previousDevices }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previousDevices) {
        queryClient.setQueryData(['devices'], ctx.previousDevices)
      }
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['devices'] })
      queryClient.invalidateQueries({ queryKey: ['device', vars.dongleId] })
    },
  })
}
