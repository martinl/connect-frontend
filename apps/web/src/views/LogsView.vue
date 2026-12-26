<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Download, RefreshCw } from 'lucide-vue-next'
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

const filteredBootlogs = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = bootlogs.value ?? []
  return q ? list.filter((f) => f.toLowerCase().includes(q)) : list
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
      :placeholder="tab === 'bootlogs' ? 'Search bootlog filenames…' : 'Filter cloudlog lines…'"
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
            v-for="file in filteredBootlogs"
            :key="file"
            class="flex items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <span class="truncate font-mono text-xs">{{ file }}</span>
            <Button
              v-if="getBootlogDownloadUrl(dongleId, file)"
              as-child
              variant="ghost"
              size="sm"
            >
              <a
                :href="getBootlogDownloadUrl(dongleId, file)"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download class="h-4 w-4" />
                <span>Download</span>
              </a>
            </Button>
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
