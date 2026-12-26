<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Car, Check, Clock, Film, Pencil, Route as RouteIcon, ShieldCheck, X } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import MapView from '@/components/MapView.vue'
import { useDevicesQuery, useDeviceStatsQuery } from '@/api/queries/account'
import { useDeviceLocationQuery, useUpdateDeviceAliasMutation } from '@/api/queries/devices'
import { usePreferencesStore } from '@/stores/preferences'
import {
  formatAccuracyFromMeters,
  formatDistanceFromMiles,
  formatDurationMinutes,
  formatRelativeTime,
  formatSpeedFromMps,
  isDeviceOnline,
} from '@/lib/format'

const route = useRoute()
const router = useRouter()
const prefs = usePreferencesStore()

const { data: devices, isLoading: devicesLoading, isError: devicesError } = useDevicesQuery()

const activeDevice = computed(() => {
  const param = route.params.dongleId
  if (typeof param === 'string' && param) {
    return devices.value?.find((d) => d.dongle_id === param) ?? null
  }
  return devices.value?.[0] ?? null
})

const dongleId = computed(() => activeDevice.value?.dongle_id ?? '')
const { data: stats, isLoading: statsLoading } = useDeviceStatsQuery(dongleId)
const { data: location, isLoading: locationLoading } = useDeviceLocationQuery(dongleId)
const aliasMutation = useUpdateDeviceAliasMutation()

const online = computed(() => isDeviceOnline(activeDevice.value?.last_athena_ping))

const editingAlias = ref(false)
const aliasDraft = ref('')

function startAliasEdit() {
  if (!activeDevice.value?.is_owner) return
  aliasDraft.value = activeDevice.value.alias || ''
  editingAlias.value = true
}

function saveAlias() {
  if (!activeDevice.value || !aliasDraft.value.trim()) return
  aliasMutation.mutate({
    dongleId: activeDevice.value.dongle_id,
    alias: aliasDraft.value.trim(),
  })
  editingAlias.value = false
}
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

    <template v-else>
      <!-- Header -->
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2.5">
            <template v-if="editingAlias">
              <form class="flex items-center gap-1.5" @submit.prevent="saveAlias">
                <Input v-model="aliasDraft" class="h-9 w-52" aria-label="Device alias" />
                <Button type="submit" size="icon" class="h-9 w-9" aria-label="Save alias">
                  <Check class="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="h-9 w-9"
                  aria-label="Cancel alias edit"
                  @click="editingAlias = false"
                >
                  <X class="h-4 w-4" />
                </Button>
              </form>
            </template>
            <template v-else>
              <h1 class="text-2xl font-semibold tracking-tight">
                {{ activeDevice.alias || activeDevice.dongle_id }}
              </h1>
              <Button
                v-if="activeDevice.is_owner"
                variant="ghost"
                size="icon"
                class="h-8 w-8 text-muted-foreground"
                aria-label="Rename device"
                @click="startAliasEdit"
              >
                <Pencil class="h-3.5 w-3.5" />
              </Button>
            </template>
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

        <div class="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            <ShieldCheck class="h-3 w-3" />
            {{ activeDevice.is_owner ? 'Owner' : 'Shared viewer' }}
          </Badge>
          <Badge variant="outline" class="capitalize">
            {{ activeDevice.device_type }}
          </Badge>
          <Button
            size="sm"
            variant="secondary"
            @click="router.push({ name: 'device-routes', params: { dongleId: activeDevice.dongle_id } })"
          >
            <Film class="h-4 w-4" />
            <span>View drives</span>
          </Button>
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

      <!-- Location & device metadata -->
      <div class="grid gap-4 lg:grid-cols-3">
        <Card class="lg:col-span-2">
          <CardHeader class="pb-3">
            <CardTitle class="text-base">Last Known Location</CardTitle>
            <CardDescription v-if="location">
              Updated {{ formatRelativeTime(location.time) }} ·
              {{ formatAccuracyFromMeters(location.accuracy, prefs.units) }} ·
              {{ formatSpeedFromMps(location.speed, prefs.units) }}
            </CardDescription>
            <CardDescription v-else-if="locationLoading">
              Loading GPS location…
            </CardDescription>
            <CardDescription v-else>
              Location unavailable for this device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Skeleton v-if="locationLoading" class="h-[260px] w-full rounded-lg" />
            <div v-else-if="location" class="h-[260px]">
              <MapView :center="{ lat: location.lat, lng: location.lng }" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle class="text-base">Device Details</CardTitle>
          </CardHeader>
          <CardContent class="space-y-3 text-sm">
            <div class="flex justify-between gap-2">
              <span class="text-muted-foreground">openpilot</span>
              <span class="truncate font-mono text-xs">{{ activeDevice.openpilot_version || '—' }}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-muted-foreground">Serial</span>
              <span class="truncate font-mono text-xs">{{ activeDevice.serial || '—' }}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-muted-foreground">Paired</span>
              <span>{{ activeDevice.is_paired ? 'Yes' : 'No' }}</span>
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-muted-foreground">SIM ID</span>
              <span class="truncate font-mono text-xs">{{ activeDevice.sim_id || '—' }}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
