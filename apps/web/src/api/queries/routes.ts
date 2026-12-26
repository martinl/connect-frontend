import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useAuthStore } from '@/stores/auth'
import {
  getEventOffsetSeconds,
  getSegmentDataUrl,
  type RouteCoordPoint,
  type RouteEventItem,
} from '@/lib/route'

export type Route = components['schemas']['Route']
export type RouteSegment = components['schemas']['RouteSegment']

export function useRoutesSegmentsQuery(
  dongleId: MaybeRefOrGetter<string | null | undefined>,
  startMs: MaybeRefOrGetter<number>,
  endMs: MaybeRefOrGetter<number>,
) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId) || '')
  const start = computed(() => Math.floor(toValue(startMs)))
  const end = computed(() => Math.floor(toValue(endMs)))
  return useQuery({
    queryKey: computed(() => ['routes-segments', id.value, start.value, end.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/routes_segments', {
        params: {
          path: { dongleId: id.value },
          query: { start: start.value, end: end.value },
        },
      })
      if (error || !data) throw new Error('Failed to load routes')
      return data
    },
  })
}

export function usePreservedRoutesQuery(dongleId: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId) || '')
  return useQuery({
    queryKey: computed(() => ['routes-preserved', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/devices/{dongleId}/routes/preserved', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load preserved routes')
      return data
    },
  })
}

export function useRouteQuery(routeName: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const name = computed(() => toValue(routeName) || '')
  return useQuery({
    queryKey: computed(() => ['route', name.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(name.value)),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/route/{routeName}', {
        params: { path: { routeName: name.value } },
      })
      if (error || !data) throw new Error('Failed to load route details')
      return data
    },
  })
}

export function useRouteSegmentsQuery(routeName: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const name = computed(() => toValue(routeName) || '')
  return useQuery({
    queryKey: computed(() => ['route-segments', name.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(name.value)),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/route/{routeName}/segments', {
        params: { path: { routeName: name.value } },
      })
      if (error || !data) throw new Error('Failed to load route segments')
      return data
    },
  })
}

export function useRouteFilesQuery(routeName: MaybeRefOrGetter<string | null | undefined>) {
  const auth = useAuthStore()
  const name = computed(() => toValue(routeName) || '')
  return useQuery({
    queryKey: computed(() => ['route-files', name.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(name.value)),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/route/{routeName}/files', {
        params: { path: { routeName: name.value } },
      })
      if (error || !data) throw new Error('Failed to load route files')
      return data
    },
  })
}

export function usePreserveRouteMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ routeName, preserve }: { routeName: string; preserve: boolean }) => {
      if (preserve) {
        const { error } = await apiClient.POST('/v1/route/{routeName}/preserve', {
          params: { path: { routeName } },
        })
        if (error) throw new Error('Failed to preserve route')
      } else {
        const { error } = await apiClient.DELETE('/v1/route/{routeName}/preserve', {
          params: { path: { routeName } },
        })
        if (error) throw new Error('Failed to unpreserve route')
      }
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['route', vars.routeName] })
      queryClient.invalidateQueries({ queryKey: ['routes-preserved'] })
      queryClient.invalidateQueries({ queryKey: ['routes-segments'] })
    },
  })
}

export function useDeleteRouteMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dongleId, routeId }: { dongleId: string; routeId: string }) => {
      const { error } = await apiClient.DELETE('/connectdata/delete/{dongleId}/{routeId}', {
        params: { path: { dongleId, routeId } },
      })
      if (error) throw new Error('Failed to delete route')
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: ['routes-segments', vars.dongleId] })
      queryClient.invalidateQueries({ queryKey: ['routes-preserved', vars.dongleId] })
    },
  })
}

export function useRouteShareSignatureMutation() {
  return useMutation({
    mutationFn: async (routeName: string) => {
      const { data, error } = await apiClient.GET('/v1/route/{routeName}/share_signature', {
        params: { path: { routeName } },
      })
      if (error || !data) throw new Error('Failed to generate share link')
      return data
    },
  })
}

export function useRouteCoordsQuery(
  dongleId: MaybeRefOrGetter<string>,
  routeId: MaybeRefOrGetter<string>,
  segmentNumbers: MaybeRefOrGetter<number[]>,
) {
  const auth = useAuthStore()
  const dId = computed(() => toValue(dongleId))
  const rId = computed(() => toValue(routeId))
  const segs = computed(() => toValue(segmentNumbers))
  return useQuery({
    queryKey: computed(() => ['route-coords', dId.value, rId.value, segs.value.length]),
    enabled: computed(() => auth.isAuthenticated && Boolean(dId.value && rId.value && segs.value.length)),
    staleTime: 30 * 60 * 1000,
    queryFn: async (): Promise<RouteCoordPoint[]> => {
      const headers: HeadersInit = auth.token ? { Authorization: `JWT ${auth.token}` } : {}
      const results = await Promise.all(
        segs.value.map(async (seg) => {
          const url = getSegmentDataUrl(dId.value, rId.value, seg, 'coords.json')
          if (!url) return []
          try {
            const res = await fetch(url, { headers, credentials: 'include' })
            if (!res.ok) return []
            const raw = (await res.json()) as unknown
            if (!Array.isArray(raw)) return []
            return raw
              .filter(
                (p): p is { t?: number; lat: number; lng: number; speed?: number; dist?: number } =>
                  Boolean(p) &&
                  typeof p === 'object' &&
                  Number.isFinite(p.lat) &&
                  Number.isFinite(p.lng),
              )
              .map((p, i) => {
                const rawT = typeof p.t === 'number' ? p.t : i
                // Normalize segment-relative timestamps (0..59) so segments never interleave
                const t = rawT < 60 && seg > 0 ? seg * 60 + rawT : rawT
                return {
                  t,
                  lat: p.lat,
                  lng: p.lng,
                  speed: p.speed,
                  dist: p.dist,
                }
              })
          } catch {
            return []
          }
        }),
      )
      return results.flat().sort((a, b) => a.t - b.t)
    },
  })
}

export interface TimelineEvent {
  timeSec: number
  type: string
  state?: string
  endTimeSec?: number
}

export function useRouteEventsQuery(
  dongleId: MaybeRefOrGetter<string>,
  routeId: MaybeRefOrGetter<string>,
  segmentNumbers: MaybeRefOrGetter<number[]>,
) {
  const auth = useAuthStore()
  const dId = computed(() => toValue(dongleId))
  const rId = computed(() => toValue(routeId))
  const segs = computed(() => toValue(segmentNumbers))
  return useQuery({
    queryKey: computed(() => ['route-events', dId.value, rId.value, segs.value.length]),
    enabled: computed(() => auth.isAuthenticated && Boolean(dId.value && rId.value && segs.value.length)),
    staleTime: 30 * 60 * 1000,
    queryFn: async (): Promise<TimelineEvent[]> => {
      const headers: HeadersInit = auth.token ? { Authorization: `JWT ${auth.token}` } : {}
      const results = await Promise.all(
        segs.value.map(async (seg) => {
          const url = getSegmentDataUrl(dId.value, rId.value, seg, 'events.json')
          if (!url) return []
          try {
            const res = await fetch(url, { headers, credentials: 'include' })
            if (!res.ok) return []
            const raw = (await res.json()) as unknown
            if (!Array.isArray(raw)) return []
            return (raw as RouteEventItem[])
              .filter((ev) => Boolean(ev) && typeof ev.type === 'string')
              .map((ev) => {
                const timeSec = getEventOffsetSeconds(ev, seg)
                const data = ev.data as Record<string, unknown> | undefined
                const state = typeof data?.state === 'string' ? data.state : undefined
                const endMillis = typeof data?.end_route_offset_millis === 'number'
                  ? data.end_route_offset_millis
                  : undefined
                return {
                  timeSec,
                  type: ev.type,
                  state,
                  endTimeSec: endMillis !== undefined ? endMillis / 1000 : undefined,
                }
              })
          } catch {
            return []
          }
        }),
      )
      return results.flat().sort((a, b) => a.timeSec - b.timeSec)
    },
  })
}
