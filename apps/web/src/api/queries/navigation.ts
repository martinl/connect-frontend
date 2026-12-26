import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { apiClient } from '@/api/client'
import type { components } from '@/api/schema'
import { useAuthStore } from '@/stores/auth'

export type NavigationSavedLocation = components['schemas']['NavigationSavedLocation']
export type NavigationDestination = components['schemas']['NavigationDestination']

export function useNavLocationsQuery(dongleId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId))
  return useQuery({
    queryKey: computed(() => ['nav-locations', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/v1/navigation/{dongleId}/locations', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data) throw new Error('Failed to load saved locations')
      return data
    },
  })
}

export function useNextDestinationQuery(dongleId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => toValue(dongleId))
  return useQuery({
    queryKey: computed(() => ['nav-next', id.value]),
    enabled: computed(() => auth.isAuthenticated && Boolean(id.value)),
    staleTime: 30 * 1000,
    queryFn: async (): Promise<NavigationDestination | null> => {
      const { data, error } = await apiClient.GET('/v1/navigation/{dongleId}/next', {
        params: { path: { dongleId: id.value } },
      })
      if (error || !data || data === 'null') return null
      return data
    },
  })
}

export function useSaveNavLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      dongleId,
      location,
    }: {
      dongleId: string
      location: {
        place_name: string
        place_details: string
        latitude: number
        longitude: number
        save_type: 'favorite' | 'recent'
        label?: string | null
      }
    }) => {
      const { error } = await apiClient.PUT('/v1/navigation/{dongleId}/locations', {
        params: { path: { dongleId } },
        body: location as never,
      })
      if (error) throw new Error('Failed to save location')
    },
    onSettled: (_d, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['nav-locations', vars.dongleId] })
    },
  })
}

export function useDeleteNavLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ dongleId, id }: { dongleId: string; id: string }) => {
      const { error } = await apiClient.DELETE('/v1/navigation/{dongleId}/locations', {
        params: { path: { dongleId } },
        body: { id } as never,
      })
      if (error) throw new Error('Failed to delete location')
    },
    onSettled: (_d, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['nav-locations', vars.dongleId] })
    },
  })
}

export function useSetFavoriteLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      dongleId,
      id,
      label,
    }: {
      dongleId: string
      id: string
      label: string
    }) => {
      const { error } = await apiClient.POST('/v1/navigation/{dongleId}/set_favorite', {
        params: { path: { dongleId } },
        body: { id, label } as never,
      })
      if (error) throw new Error('Failed to update favorite')
    },
    onSettled: (_d, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['nav-locations', vars.dongleId] })
    },
  })
}

export function useSetDestinationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      dongleId,
      destination,
    }: {
      dongleId: string
      destination: NavigationDestination
    }) => {
      const { data, error } = await apiClient.POST('/v1/navigation/{dongleId}/set_destination', {
        params: { path: { dongleId } },
        body: destination as never,
      })
      if (error || !data) throw new Error('Failed to send destination')
      return data
    },
    onSettled: (_d, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['nav-next', vars.dongleId] })
    },
  })
}

export function useClearDestinationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dongleId: string) => {
      const { error } = await apiClient.POST('/v1/navigation/{dongleId}/clear_destination', {
        params: { path: { dongleId } },
      })
      if (error) throw new Error('Failed to clear destination')
    },
    onSettled: (_d, _e, dongleId) => {
      queryClient.invalidateQueries({ queryKey: ['nav-next', dongleId] })
    },
  })
}
