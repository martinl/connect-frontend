import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { apiBaseUrl, apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { getRuntimeConfig } from '@/lib/runtime-config'
import { isAthenaOfflineQueued, isSafeHttpUrl } from '@/lib/validation'
import { useAuthStore } from '@/stores/auth'

export type DeviceUser = components['schemas']['DeviceUser']

export function getBootlogDownloadUrl(dongleId: string, file: string): string {
  const encodedPath = file
    .split('/')
    .filter((seg) => seg.length > 0 && seg !== '..')
    .map(encodeURIComponent)
    .join('/')
  const url = `${apiBaseUrl}/connectdata/bootlog/${encodeURIComponent(dongleId)}/${encodedPath}`
  return isSafeHttpUrl(url, import.meta.env.DEV) ? url : ''
}

export function useRouteQlogQuery(
  routeName: MaybeRefOrGetter<string>,
  segment: MaybeRefOrGetter<number>,
  event: MaybeRefOrGetter<string>,
  limit: MaybeRefOrGetter<number>,
  offset: MaybeRefOrGetter<number>,
) {
  const auth = useAuthStore()
  const rName = computed(() => toValue(routeName))
  const seg = computed(() => toValue(segment))
  const ev = computed(() => toValue(event))
  const lim = computed(() => toValue(limit))
  const off = computed(() => toValue(offset))

  return useQuery({
    queryKey: computed(() => ['route-qlog', rName.value, seg.value, ev.value, lim.value, off.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(rName.value)),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/v1/route/{routeName}/qlog', {
        params: {
          path: { routeName: rName.value },
          query: {
            segment: seg.value,
            event: ev.value || undefined,
            limit: lim.value,
            offset: off.value,
          } as never,
        },
      })
      if (error || !response.ok) {
        throw new Error(`Qlog request failed (${response.status}).`)
      }
      return data as Record<string, unknown>
    },
  })
}

export function useBootlogsQuery(dongleId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId))
  return useQuery({
    queryKey: computed(() => ['bootlogs', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/bootlogs', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load bootlogs')
      return data
    },
  })
}

export function useCloudlogsQuery(dongleId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId))
  return useQuery({
    queryKey: computed(() => ['cloudlogs', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/cloudlogs', {
        params: { path: { dongleId: id.value } },
      })
      if (error) throw new Error('Failed to load cloudlogs')
      return data
    },
  })
}

export function useAthenaOfflineQueueQuery(dongleId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId))
  return useQuery({
    queryKey: computed(() => ['athena-offline-queue', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/athena_offline_queue', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load Athena offline queue')
      return data
    },
  })
}

export interface AthenaCallResult {
  queued: boolean
  raw: unknown
}

export function useAthenaRpcMutation() {
  const auth = useAuthStore()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      dongleId,
      method,
      params,
    }: {
      dongleId: string
      method: string
      params?: Record<string, unknown>
    }): Promise<AthenaCallResult> => {
      const endpoint = getRuntimeConfig().athenaEndpoint.replace(/\/+$/, '')
      const url = `${endpoint}/${encodeURIComponent(dongleId)}`
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        ...(auth.token ? { Authorization: `JWT ${auth.token}` } : {}),
      }
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          id: 0,
          jsonrpc: '2.0',
          method,
          ...(params ? { params } : {}),
        }),
      })
      if (!res.ok) {
        throw new Error(`Athena request failed (${res.status}).`)
      }
      const raw = (await res.json()) as { result?: unknown; error?: unknown }
      return {
        queued: isAthenaOfflineQueued(raw?.result),
        raw,
      }
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['athena-offline-queue', vars.dongleId] })
    },
  })
}

export function useDeviceUsersQuery(dongleId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId))
  return useQuery({
    queryKey: computed(() => ['device-users', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/users', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load device users')
      return data
    },
  })
}

export function useAddDeviceUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dongleId, email }: { dongleId: string; email: string }) => {
      const { error } = await apiClient.POST('/v1/devices/{dongleId}/add_user', {
        params: { path: { dongleId } },
        body: { email },
      })
      if (error) throw new Error('Failed to grant device access')
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['device-users', vars.dongleId] })
    },
  })
}

export function useRemoveDeviceUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dongleId, email }: { dongleId: string; email: string }) => {
      const { error } = await apiClient.POST('/v1/devices/{dongleId}/del_user', {
        params: { path: { dongleId } },
        body: { email },
      })
      if (error) throw new Error('Failed to revoke device access')
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['device-users', vars.dongleId] })
    },
  })
}

export function useToggleFirehoseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dongleId, firehose }: { dongleId: string; firehose: boolean }) => {
      const { error } = await apiClient.POST('/v1/devices/{dongleId}/firehose', {
        params: { path: { dongleId } },
        body: { firehose },
      })
      if (error) throw new Error('Failed to toggle firehose mode')
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['device', vars.dongleId] })
    },
  })
}

export function useUnpairDeviceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dongleId: string) => {
      const { error } = await apiClient.POST('/v1/devices/{dongleId}/unpair', {
        params: { path: { dongleId } },
      })
      if (error) throw new Error('Failed to unpair device')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] })
    },
  })
}

export function useDeleteDeviceDataMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dongleId: string) => {
      const { error } = await apiClient.DELETE('/connectdata/delete/{dongleId}', {
        params: { path: { dongleId } },
      })
      if (error) throw new Error('Failed to delete device data')
    },
    onSettled: (_data, _err, dongleId) => {
      queryClient.invalidateQueries({ queryKey: ['routes-segments', dongleId] })
      queryClient.invalidateQueries({ queryKey: ['routes-preserved', dongleId] })
    },
  })
}
