<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { RefreshCw, ShieldAlert } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useMeQuery } from '@/api/queries/account'
import {
  useAdminCloudlogsQuery,
  useAdminDevicesQuery,
  useAdminStatsQuery,
  useAdminUsersQuery,
} from '@/api/queries/admin'

const route = useRoute()
const router = useRouter()

const { data: me, isLoading: meLoading } = useMeQuery()
const isSuperuser = computed(() => Boolean(me.value?.superuser))

const tab = computed(() => {
  const q = route.query.tab
  return q === 'devices' || q === 'users' || q === 'cloudlogs' ? q : 'overview'
})
const search = ref('')

const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } =
  useAdminStatsQuery(computed(() => isSuperuser.value && tab.value === 'overview'))
const { data: devices, isLoading: devicesLoading, isError: devicesError, refetch: refetchDevices } =
  useAdminDevicesQuery(computed(() => isSuperuser.value && tab.value === 'devices'))
const { data: users, isLoading: usersLoading, isError: usersError, refetch: refetchUsers } =
  useAdminUsersQuery(computed(() => isSuperuser.value && tab.value === 'users'))
const { data: cloudlogs, isLoading: logsLoading, isError: logsError, refetch: refetchLogs } =
  useAdminCloudlogsQuery(computed(() => isSuperuser.value && tab.value === 'cloudlogs'))

function asArray(val: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(val)) return val as Array<Record<string, unknown>>
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>
    for (const key of ['devices', 'users', 'items', 'data']) {
      if (Array.isArray(obj[key])) return obj[key] as Array<Record<string, unknown>>
    }
  }
  return []
}

const filteredDevices = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = asArray(devices.value)
  return q ? list.filter((d) => JSON.stringify(d).toLowerCase().includes(q)) : list
})

const filteredUsers = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = asArray(users.value)
  return q ? list.filter((u) => JSON.stringify(u).toLowerCase().includes(q)) : list
})

const formattedCloudlogs = computed(() => {
  if (!cloudlogs.value) return ''
  const raw =
    typeof cloudlogs.value === 'string'
      ? cloudlogs.value
      : JSON.stringify(cloudlogs.value, null, 2)
  const q = search.value.trim().toLowerCase()
  if (!q) return raw
  return raw
    .split('\n')
    .filter((line) => line.toLowerCase().includes(q))
    .join('\n')
})

function setTab(next: 'overview' | 'devices' | 'users' | 'cloudlogs') {
  search.value = ''
  router.replace({ query: { tab: next } })
}

function refreshCurrent() {
  if (tab.value === 'overview') refetchStats()
  else if (tab.value === 'devices') refetchDevices()
  else if (tab.value === 'users') refetchUsers()
  else refetchLogs()
}

function formatStatValue(val: unknown): string {
  if (typeof val === 'number') return Number.isInteger(val) ? String(val) : val.toFixed(1)
  if (typeof val === 'string' || typeof val === 'boolean') return String(val)
  return JSON.stringify(val)
}
</script>

<template>
  <div class="space-y-6">
    <div v-if="meLoading" class="space-y-4">
      <Skeleton class="h-8 w-40" />
      <Skeleton class="h-32 w-full" />
    </div>

    <Card v-else-if="!isSuperuser" class="border-destructive/40">
      <CardHeader class="flex flex-row items-start gap-3 space-y-0">
        <ShieldAlert class="mt-0.5 h-5 w-5 text-destructive" />
        <div>
          <CardTitle>Superuser access required</CardTitle>
          <CardDescription>You do not have permission to view platform administration data.</CardDescription>
        </div>
      </CardHeader>
    </Card>

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold tracking-tight">Admin</h1>
          <p class="text-sm text-muted-foreground">Platform overview and diagnostics.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex rounded-md border bg-card p-0.5">
            <Button
              v-for="t in (['overview', 'devices', 'users', 'cloudlogs'] as const)"
              :key="t"
              size="sm"
              :variant="tab === t ? 'default' : 'ghost'"
              class="h-8 text-xs capitalize"
              @click="setTab(t)"
            >
              {{ t }}
            </Button>
          </div>
          <Button size="icon" variant="outline" class="h-9 w-9" aria-label="Refresh admin data" @click="refreshCurrent">
            <RefreshCw class="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Input
        v-if="tab !== 'overview'"
        v-model="search"
        :placeholder="`Filter ${tab}…`"
        class="max-w-sm"
        :aria-label="`Filter ${tab}`"
      />

      <!-- Overview -->
      <template v-if="tab === 'overview'">
        <div v-if="statsLoading" class="grid gap-4 sm:grid-cols-3">
          <Skeleton v-for="i in 6" :key="i" class="h-24 w-full" />
        </div>
        <Card v-else-if="statsError">
          <CardHeader>
            <CardTitle>Unable to load stats</CardTitle>
            <CardDescription>Verify superuser permissions and API availability.</CardDescription>
          </CardHeader>
        </Card>
        <div v-else-if="stats" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card v-for="[key, val] in Object.entries(stats)" :key="key">
            <CardHeader class="pb-2">
              <CardDescription class="font-mono text-xs">{{ key }}</CardDescription>
            </CardHeader>
            <CardContent>
              <div class="truncate text-2xl font-semibold tabular-nums">
                {{ formatStatValue(val) }}
              </div>
            </CardContent>
          </Card>
        </div>
      </template>

      <!-- Devices -->
      <template v-else-if="tab === 'devices'">
        <Skeleton v-if="devicesLoading" class="h-48 w-full" />
        <Card v-else-if="devicesError">
          <CardHeader>
            <CardTitle>Unable to load devices</CardTitle>
          </CardHeader>
        </Card>
        <Card v-else>
          <CardContent class="divide-y p-0">
            <div
              v-for="(d, idx) in filteredDevices"
              :key="String(d.dongle_id ?? idx)"
              class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <div class="min-w-0">
                <RouterLink
                  v-if="typeof d.dongle_id === 'string'"
                  :to="`/devices/${d.dongle_id}`"
                  class="font-medium hover:underline"
                >
                  {{ d.alias || d.dongle_id }}
                </RouterLink>
                <p class="font-mono text-xs text-muted-foreground">{{ d.dongle_id }}</p>
              </div>
              <Badge v-if="d.device_type" variant="outline" class="capitalize">
                {{ d.device_type }}
              </Badge>
            </div>
            <p v-if="!filteredDevices.length" class="p-4 text-sm text-muted-foreground">No devices found.</p>
          </CardContent>
        </Card>
      </template>

      <!-- Users -->
      <template v-else-if="tab === 'users'">
        <Skeleton v-if="usersLoading" class="h-48 w-full" />
        <Card v-else-if="usersError">
          <CardHeader>
            <CardTitle>Unable to load users</CardTitle>
          </CardHeader>
        </Card>
        <Card v-else>
          <CardContent class="divide-y p-0">
            <div
              v-for="(u, idx) in filteredUsers"
              :key="String(u.id ?? u.user_id ?? idx)"
              class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <div class="min-w-0">
                <p class="truncate font-medium">{{ u.email || u.user_id || u.id }}</p>
                <p class="truncate font-mono text-xs text-muted-foreground">{{ u.user_id || u.id }}</p>
              </div>
              <Badge v-if="u.superuser" variant="warning">Superuser</Badge>
            </div>
            <p v-if="!filteredUsers.length" class="p-4 text-sm text-muted-foreground">No users found.</p>
          </CardContent>
        </Card>
      </template>

      <!-- Cloudlogs -->
      <template v-else>
        <Skeleton v-if="logsLoading" class="h-64 w-full" />
        <Card v-else-if="logsError">
          <CardHeader>
            <CardTitle>Unable to load global cloudlogs</CardTitle>
          </CardHeader>
        </Card>
        <Card v-else>
          <CardContent class="p-4">
            <pre
              v-if="formattedCloudlogs"
              class="max-h-[60vh] overflow-auto font-mono text-xs whitespace-pre-wrap break-all"
            >{{ formattedCloudlogs }}</pre>
            <p v-else class="text-sm text-muted-foreground">No cloudlogs available.</p>
          </CardContent>
        </Card>
      </template>
    </template>
  </div>
</template>
