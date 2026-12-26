<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Car, Clock, Route as RouteIcon, ShieldCheck } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useDevicesQuery, useDeviceStatsQuery } from '@/api/queries/account'
import { usePreferencesStore } from '@/stores/preferences'
import {
  formatDistanceFromMiles,
  formatDurationMinutes,
  formatRelativeTime,
  isDeviceOnline,
} from '@/lib/format'

const route = useRoute()
const prefs = usePreferencesStore()

const { data: devices, isLoading: devicesLoading, isError: devicesError } = useDevicesQuery()

const activeDevice = computed(() => {
  const param = route.params.dongleId
  if (typeof param === 'string' && param) {
    return devices.value?.find((d) => d.dongle_id === param) ?? null
  }
  return devices.value?.[0] ?? null
})

const { data: stats, isLoading: statsLoading } = useDeviceStatsQuery(
  computed(() => activeDevice.value?.dongle_id),
)

const online = computed(() => isDeviceOnline(activeDevice.value?.last_athena_ping))
</script>

<template>
  <div class="space-y-6">
    <!-- Loading -->
    <div v-if="devicesLoading" class="space-y-6">
      <div class="space-y-2">
        <Skeleton class="h-8 w-56" />
        <Skeleton class="h-4 w-40" />
      </div>
      <div class="grid gap-4 sm:grid-cols-3">
        <Skeleton class="h-28 w-full" />
        <Skeleton class="h-28 w-full" />
        <Skeleton class="h-28 w-full" />
      </div>
    </div>

    <!-- Error -->
    <Card v-else-if="devicesError">
      <CardHeader>
        <CardTitle>Unable to load devices</CardTitle>
        <CardDescription>
          Check your connection and API availability, then refresh the page.
        </CardDescription>
      </CardHeader>
    </Card>

    <!-- Empty -->
    <Card v-else-if="!activeDevice">
      <CardHeader>
        <CardTitle>No devices paired</CardTitle>
        <CardDescription>
          Once an openpilot device is paired with your account, it will appear here.
        </CardDescription>
      </CardHeader>
    </Card>

    <!-- Active device overview (Phase 1 foundation) -->
    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2.5">
            <h1 class="text-2xl font-semibold tracking-tight">
              {{ activeDevice.alias || activeDevice.dongle_id }}
            </h1>
            <Badge :variant="online ? 'success' : 'secondary'">
              <span
                :class="[
                  'h-1.5 w-1.5 rounded-full',
                  online ? 'bg-emerald-500' : 'bg-zinc-400',
                ]"
              />
              {{ online ? 'Online' : 'Offline' }}
            </Badge>
          </div>
          <p class="font-mono text-xs text-muted-foreground">
            {{ activeDevice.dongle_id }}
            <span class="mx-1.5">·</span>
            <span class="font-sans">Last ping: {{ formatRelativeTime(activeDevice.last_athena_ping) }}</span>
          </p>
        </div>

        <div class="flex items-center gap-2">
          <Badge variant="outline">
            <ShieldCheck class="h-3 w-3" />
            {{ activeDevice.is_owner ? 'Owner' : 'Shared viewer' }}
          </Badge>
          <Badge variant="outline" class="capitalize">
            {{ activeDevice.device_type }}
          </Badge>
        </div>
      </div>

      <!-- Driving stats -->
      <div class="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader class="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>All-time distance</CardDescription>
            <RouteIcon class="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Skeleton v-if="statsLoading" class="h-8 w-28" />
            <div v-else class="text-2xl font-semibold tabular-nums">
              {{ stats?.all ? formatDistanceFromMiles(stats.all.distance, prefs.units) : '—' }}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>All-time duration</CardDescription>
            <Clock class="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Skeleton v-if="statsLoading" class="h-8 w-24" />
            <div v-else class="text-2xl font-semibold tabular-nums">
              {{ stats?.all ? formatDurationMinutes(stats.all.minutes) : '—' }}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Total routes</CardDescription>
            <Car class="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Skeleton v-if="statsLoading" class="h-8 w-16" />
            <div v-else class="text-2xl font-semibold tabular-nums">
              {{ stats?.all ? stats.all.routes : '—' }}
            </div>
          </CardContent>
        </Card>
      </div>

      <!-- Phase 2 preview card -->
      <Card>
        <CardHeader>
          <CardTitle class="text-base">Drives & Location Map</CardTitle>
          <CardDescription>
            Route list, HLS playback, synchronized timeline, and MapLibre/OpenFreeMap views are coming in Phase 2.
          </CardDescription>
        </CardHeader>
        <CardContent class="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <span class="text-muted-foreground">openpilot version: </span>
            <span class="font-mono text-xs">{{ activeDevice.openpilot_version || '—' }}</span>
          </div>
          <div>
            <span class="text-muted-foreground">Serial: </span>
            <span class="font-mono text-xs">{{ activeDevice.serial || '—' }}</span>
          </div>
        </CardContent>
      </Card>
    </template>
  </div>
</template>
