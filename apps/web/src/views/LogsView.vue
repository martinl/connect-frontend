<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Download, RefreshCw } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useDevicesQuery } from '@/api/queries/account'
import {
  getBootlogDownloadUrl,
  useBootlogsQuery,
  useCloudlogsQuery,
} from '@/api/queries/ops'
import type { components } from '@/api/schema'
import { formatRouteDateTime } from '@/lib/route'

type Bootlog = components['schemas']['Bootlog']

const route = useRoute()
const router = useRouter()

const { data: devices } = useDevicesQuery()
const dongleId = computed(() => {
  const p = route.params.dongleId
  return typeof p === 'string' && p ? p : (devices.value?.[0]?.dongle_id ?? '')
})

const tab = computed(() => (route.query.tab === 'cloudlogs' ? 'cloudlogs' : 'bootlogs'))
const search = ref('')

const {
  data: bootlogs,
  isLoading: bootLoading,
  isError: bootError,
  refetch: refetchBoot,
} = useBootlogsQuery(dongleId)

const {
  data: cloudlogs,
  isLoading: cloudLoading,
  isError: cloudError,
  refetch: refetchCloud,
} = useCloudlogsQuery(dongleId)

function basename(path: string): string {
  const parts = path.split('/')
  return parts[parts.length - 1] || path
}

function relativeBootPath(key: string): string {
  const marker = '/boot/'
  const idx = key.indexOf(marker)
  return idx >= 0 ? key.slice(idx + marker.length) : basename(key)
}

function matchesSearch(item: Bootlog, q: string): boolean {
  return (
    item.raw_key.toLowerCase().includes(q) ||
    (item.unlog_key?.toLowerCase().includes(q) ?? false) ||
    item.kind.toLowerCase().includes(q) ||
    (item.recorded_at?.toLowerCase().includes(q) ?? false) ||
    item.created_at.toLowerCase().includes(q)
  )
}

const filteredBootlogs = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = bootlogs.value ?? []
  return q ? list.filter((item) => matchesSearch(item, q)) : list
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

function setTab(next: 'bootlogs' | 'cloudlogs') {
  router.replace({ query: { tab: next } })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Logs</h1>
        <p class="font-mono text-xs text-muted-foreground">{{ dongleId || 'Select a device' }}</p>
      </div>
      <div class="flex items-center gap-2">
        <div class="flex rounded-md border bg-card p-0.5">
          <Button
            size="sm"
            :variant="tab === 'bootlogs' ? 'default' : 'ghost'"
            class="h-8 text-xs"
            @click="setTab('bootlogs')"
          >
            Bootlogs
          </Button>
          <Button
            size="sm"
            :variant="tab === 'cloudlogs' ? 'default' : 'ghost'"
            class="h-8 text-xs"
            @click="setTab('cloudlogs')"
          >
            Cloudlogs
          </Button>
        </div>
        <Button
          size="icon"
          variant="outline"
          class="h-9 w-9"
          aria-label="Refresh logs"
          @click="tab === 'bootlogs' ? refetchBoot() : refetchCloud()"
        >
          <RefreshCw class="h-4 w-4" />
        </Button>
      </div>
    </div>

    <Input
      v-model="search"
      :placeholder="tab === 'bootlogs' ? 'Search bootlogs…' : 'Filter cloudlog lines…'"
      class="max-w-sm"
      aria-label="Search logs"
    />

    <!-- Bootlogs -->
    <template v-if="tab === 'bootlogs'">
      <div v-if="bootLoading" class="space-y-2">
        <Skeleton v-for="i in 5" :key="i" class="h-12 w-full" />
      </div>
      <Card v-else-if="bootError">
        <CardHeader>
          <CardTitle>Unable to load bootlogs</CardTitle>
          <CardDescription>Check connectivity and try refreshing.</CardDescription>
        </CardHeader>
      </Card>
      <Card v-else-if="!filteredBootlogs.length">
        <CardHeader>
          <CardTitle>No bootlogs found</CardTitle>
          <CardDescription>No bootlog files match your current filter.</CardDescription>
        </CardHeader>
      </Card>
      <Card v-else>
        <CardContent class="divide-y p-0">
          <div
            v-for="item in filteredBootlogs"
            :key="item.id"
            class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate font-mono text-xs">{{ basename(item.raw_key) }}</p>
                <Badge variant="outline" class="text-[10px] capitalize">{{ item.kind }}</Badge>
              </div>
              <p class="text-[11px] text-muted-foreground tabular-nums">
                {{ formatRouteDateTime(item.recorded_at || item.created_at) }}
              </p>
            </div>
            <div class="flex items-center gap-1">
              <Button
                v-if="item.unlog_key && getBootlogDownloadUrl(dongleId, relativeBootPath(item.unlog_key))"
                as-child
                variant="ghost"
                size="sm"
              >
                <a
                  :href="getBootlogDownloadUrl(dongleId, relativeBootPath(item.unlog_key))"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download class="h-4 w-4" />
                  <span>Unlog</span>
                </a>
              </Button>
              <Button
                v-if="getBootlogDownloadUrl(dongleId, relativeBootPath(item.raw_key))"
                as-child
                variant="ghost"
                size="sm"
              >
                <a
                  :href="getBootlogDownloadUrl(dongleId, relativeBootPath(item.raw_key))"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download class="h-4 w-4" />
                  <span>Raw</span>
                </a>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </template>

    <!-- Cloudlogs -->
    <template v-else>
      <Skeleton v-if="cloudLoading" class="h-64 w-full rounded-xl" />
      <Card v-else-if="cloudError">
        <CardHeader>
          <CardTitle>Unable to load cloudlogs</CardTitle>
          <CardDescription>Check connectivity and try refreshing.</CardDescription>
        </CardHeader>
      </Card>
      <Card v-else>
        <CardContent class="p-4">
          <pre
            v-if="formattedCloudlogs"
            class="max-h-[60vh] overflow-auto font-mono text-xs whitespace-pre-wrap break-all"
          >{{ formattedCloudlogs }}</pre>
          <p v-else class="text-sm text-muted-foreground">No cloudlog entries available.</p>
        </CardContent>
      </Card>
    </template>
  </div>
</template>
