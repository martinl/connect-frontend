<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bookmark, Clock, Film, RotateCcw, Route as RouteIcon } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import RouteSpriteStrip from '@/components/RouteSpriteStrip.vue'
import { useDevicesQuery } from '@/api/queries/account'
import {
  usePreserveRouteMutation,
  usePreservedRoutesQuery,
  useRoutesSegmentsQuery,
} from '@/api/queries/routes'
import { usePreferencesStore } from '@/stores/preferences'
import { formatDistanceFromMiles } from '@/lib/format'
import {
  formatPlaybackTime,
  formatRouteDateTime,
  getRangeStartMs,
  getRouteDurationSeconds,
  parseRouteName,
} from '@/lib/route'

const route = useRoute()
const router = useRouter()
const prefs = usePreferencesStore()

const { data: devices } = useDevicesQuery()

const dongleId = computed(() => {
  const param = route.params.dongleId
  if (typeof param === 'string' && param) return param
  return devices.value?.[0]?.dongle_id ?? ''
})

const activeDevice = computed(() => devices.value?.find((d) => d.dongle_id === dongleId.value) ?? null)
const isOwner = computed(() => Boolean(activeDevice.value?.is_owner))

const rangeFilter = computed(() => {
  const q = route.query.range
  return q === '7d' || q === 'all' ? q : '30d'
})

const preservedOnly = computed(() => route.query.preserved === '1')

const startMs = computed(() => getRangeStartMs(rangeFilter.value))
const endMs = computed(() => Date.now())

const {
  data: routesSegments,
  isLoading: loadingAll,
  isError: errorAll,
  refetch: refetchAll,
} = useRoutesSegmentsQuery(dongleId, startMs, endMs)

const {
  data: preservedRoutes,
  isLoading: loadingPreserved,
  isError: errorPreserved,
  refetch: refetchPreserved,
} = usePreservedRoutesQuery(dongleId)

const preserveMutation = usePreserveRouteMutation()

const preservedSet = computed(() => new Set((preservedRoutes.value ?? []).map((r) => r.fullname)))

const isLoading = computed(() => (preservedOnly.value ? loadingPreserved.value : loadingAll.value))
const isError = computed(() => (preservedOnly.value ? errorPreserved.value : errorAll.value))

const displayedRoutes = computed(() => {
  const list = preservedOnly.value ? preservedRoutes.value ?? [] : routesSegments.value ?? []
  return [...list].sort((a, b) => (b.start_time ?? 0) - (a.start_time ?? 0))
})

function updateFilters(patch: { range?: string; preserved?: boolean }) {
  const nextQuery = { ...route.query }
  if (patch.range !== undefined) nextQuery.range = patch.range
  if (patch.preserved !== undefined) {
    if (patch.preserved) nextQuery.preserved = '1'
    else delete nextQuery.preserved
  }
  router.replace({ query: nextQuery })
}

function resetFilters() {
  router.replace({ query: { range: '30d' } })
}

function openRoute(fullname: string) {
  const parsed = parseRouteName(fullname)
  if (!parsed) return
  router.push({
    name: 'route-detail',
    params: { dongleId: parsed.dongleId, routeId: parsed.routeId },
  })
}

function togglePreserve(fullname: string) {
  if (!isOwner.value) return
  preserveMutation.mutate({ routeName: fullname, preserve: !preservedSet.value.has(fullname) })
}

function retry() {
  if (preservedOnly.value) refetchPreserved()
  else refetchAll()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Drives</h1>
        <p class="text-sm text-muted-foreground">
          {{ activeDevice?.alias || dongleId || 'Select a device' }}
        </p>
      </div>

      <!-- URL-synced filters -->
      <div class="flex flex-wrap items-center gap-2">
        <div v-if="!preservedOnly" class="flex rounded-md border bg-card p-0.5">
          <Button
            v-for="opt in ['7d', '30d', 'all']"
            :key="opt"
            size="sm"
            :variant="rangeFilter === opt ? 'default' : 'ghost'"
            class="h-8 px-3 text-xs capitalize"
            @click="updateFilters({ range: opt })"
          >
            {{ opt === 'all' ? 'All' : opt }}
          </Button>
        </div>
        <Button
          size="sm"
          :variant="preservedOnly ? 'default' : 'outline'"
          class="h-9"
          @click="updateFilters({ preserved: !preservedOnly })"
        >
          <Bookmark class="h-3.5 w-3.5" />
          <span>Preserved</span>
        </Button>
      </div>
    </div>

    <!-- Loading skeletons -->
    <div v-if="isLoading" class="space-y-3">
      <Skeleton v-for="i in 5" :key="i" class="h-20 w-full rounded-xl" />
    </div>

    <!-- Error -->
    <Card v-else-if="isError">
      <CardHeader>
        <CardTitle>Unable to load drives</CardTitle>
        <CardDescription>There was a problem fetching routes from the API.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button size="sm" variant="secondary" @click="retry">
          <RotateCcw class="h-3.5 w-3.5" />
          <span>Retry</span>
        </Button>
      </CardContent>
    </Card>

    <!-- Empty state -->
    <Card v-else-if="!displayedRoutes.length">
      <CardHeader>
        <CardTitle>{{ preservedOnly ? 'No preserved routes' : 'No routes found' }}</CardTitle>
        <CardDescription>
          {{
            preservedOnly
              ? 'Bookmark important drives to keep them listed here.'
              : 'No drives were recorded in this date range.'
          }}
        </CardDescription>
      </CardHeader>
      <CardContent v-if="preservedOnly || rangeFilter !== 'all'">
        <Button size="sm" variant="outline" @click="resetFilters">Reset filters</Button>
      </CardContent>
    </Card>

    <!-- Route list -->
    <div v-else class="space-y-2.5">
      <Card
        v-for="item in displayedRoutes"
        :key="item.fullname"
        class="cursor-pointer overflow-hidden transition-colors hover:border-foreground/30 hover:bg-accent/30"
        @click="openRoute(item.fullname)"
      >
        <CardContent class="flex flex-wrap items-center justify-between gap-4 p-4">
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
              <Film class="h-4 w-4" />
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-medium tabular-nums">
                  {{ formatRouteDateTime(item.start_time) }}
                </span>
                <Badge v-if="preservedSet.has(item.fullname)" variant="warning">
                  <Bookmark class="h-3 w-3" />
                  Preserved
                </Badge>
              </div>
              <p class="truncate font-mono text-xs text-muted-foreground">
                {{ item.fullname }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-4 text-sm text-muted-foreground">
            <span class="flex items-center gap-1 tabular-nums">
              <Clock class="h-3.5 w-3.5" />
              {{ formatPlaybackTime(getRouteDurationSeconds(item)) }}
            </span>
            <span class="flex items-center gap-1 tabular-nums">
              <RouteIcon class="h-3.5 w-3.5" />
              {{ formatDistanceFromMiles(item.length, prefs.units) }}
            </span>
            <Button
              v-if="isOwner"
              variant="ghost"
              size="icon"
              class="h-9 w-9"
              :aria-label="preservedSet.has(item.fullname) ? 'Unpreserve route' : 'Preserve route'"
              @click.stop="togglePreserve(item.fullname)"
            >
              <Bookmark
                :class="[
                  'h-4 w-4',
                  preservedSet.has(item.fullname) ? 'fill-amber-400 text-amber-400' : '',
                ]"
              />
            </Button>
          </div>
        </CardContent>
        <RouteSpriteStrip
          v-if="parseRouteName(item.fullname)"
          :dongle-id="parseRouteName(item.fullname)!.dongleId"
          :route-id="parseRouteName(item.fullname)!.routeId"
          :segment-count="Math.max(1, Math.ceil(getRouteDurationSeconds(item) / 60))"
          :max-segments="24"
          class="border-t"
        />
      </Card>
    </div>
  </div>
</template>
