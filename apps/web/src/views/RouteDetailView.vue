<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  Share2,
  Trash2,
} from 'lucide-vue-next'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import MapView from '@/components/MapView.vue'
import RoutePlayer from '@/components/RoutePlayer.vue'
import RouteTimeline from '@/components/RouteTimeline.vue'
import { useDevicesQuery } from '@/api/queries/account'
import {
  useDeleteRouteMutation,
  usePreserveRouteMutation,
  usePreservedRoutesQuery,
  useRouteCoordsQuery,
  useRouteEventsQuery,
  useRouteFilesQuery,
  useRouteQuery,
  useRouteSegmentsQuery,
  useRouteShareSignatureMutation,
} from '@/api/queries/routes'
import { usePreferencesStore } from '@/stores/preferences'
import { formatDistanceFromMiles } from '@/lib/format'
import {
  buildRouteName,
  formatRouteDateTime,
  getRouteDownloadUrl,
  getRouteDurationSeconds,
  getRouteHlsUrl,
} from '@/lib/route'
import { isSafeHttpUrl } from '@/lib/validation'

const route = useRoute()
const router = useRouter()
const prefs = usePreferencesStore()

const dongleId = computed(() => String(route.params.dongleId || ''))
const routeId = computed(() => String(route.params.routeId || ''))
const routeName = computed(() => buildRouteName(dongleId.value, routeId.value))

const { data: devices } = useDevicesQuery()
const activeDevice = computed(() => devices.value?.find((d) => d.dongle_id === dongleId.value) ?? null)
const isOwner = computed(() => Boolean(activeDevice.value?.is_owner))

const { data: routeData, isLoading, isError } = useRouteQuery(routeName)
const { data: segments } = useRouteSegmentsQuery(routeName)
const { data: files } = useRouteFilesQuery(routeName)
const { data: preservedRoutes } = usePreservedRoutesQuery(dongleId)

const isPreserved = computed(() =>
  Boolean(preservedRoutes.value?.some((r) => r.fullname === routeName.value)),
)

const segmentNumbers = computed(() => {
  if (segments.value?.length) return segments.value.map((s) => s.number).sort((a, b) => a - b)
  const maxSeg = Math.max(routeData.value?.maxcamera ?? -1, routeData.value?.maxqlog ?? -1)
  if (maxSeg < 0) return []
  return Array.from({ length: maxSeg + 1 }, (_, i) => i)
})

const { data: coords } = useRouteCoordsQuery(dongleId, routeId, segmentNumbers)
const { data: events } = useRouteEventsQuery(dongleId, routeId, segmentNumbers)

const preserveMutation = usePreserveRouteMutation()
const deleteMutation = useDeleteRouteMutation()
const shareMutation = useRouteShareSignatureMutation()

const initialT = Number(route.query.t)
const currentTimeSec = ref(Number.isFinite(initialT) && initialT > 0 ? initialT : 0)
const seekTarget = ref<number | null>(currentTimeSec.value > 0 ? currentTimeSec.value : null)
const playerDurationSec = ref(0)

const deleteDialogOpen = ref(false)
const shareCopied = ref(false)
const showFiles = ref(false)
const actionError = ref('')

const hlsUrl = computed(() => getRouteHlsUrl(routeName.value))
const downloadUrl = computed(() => getRouteDownloadUrl(dongleId.value, routeId.value, 'qcamera'))
const durationSec = computed(() => {
  if (playerDurationSec.value > 0) return playerDurationSec.value
  return routeData.value ? getRouteDurationSeconds(routeData.value) : 0
})

let lastUrlSync = 0
function handleTimeUpdate(sec: number) {
  currentTimeSec.value = sec
  const now = Date.now()
  if (now - lastUrlSync > 1500) {
    lastUrlSync = now
    router.replace({ query: { ...route.query, t: String(Math.floor(sec)) } })
  }
}

function handleSeek(sec: number) {
  currentTimeSec.value = sec
  seekTarget.value = sec
  router.replace({ query: { ...route.query, t: String(Math.floor(sec)) } })
}

function handlePreserve() {
  if (!isOwner.value) return
  actionError.value = ''
  preserveMutation.mutate(
    { routeName: routeName.value, preserve: !isPreserved.value },
    { onError: () => (actionError.value = 'Could not update preserve status.') },
  )
}

async function handleShare() {
  actionError.value = ''
  try {
    const sig = await shareMutation.mutateAsync(routeName.value)
    const shareUrl = `${window.location.origin}/devices/${encodeURIComponent(dongleId.value)}/routes/${encodeURIComponent(routeId.value)}?exp=${encodeURIComponent(sig.exp)}&sig=${encodeURIComponent(sig.sig)}`
    await navigator.clipboard.writeText(shareUrl)
    shareCopied.value = true
    setTimeout(() => {
      shareCopied.value = false
    }, 2000)
  } catch {
    actionError.value = 'Could not generate share link.'
  }
}

async function confirmDelete() {
  actionError.value = ''
  try {
    await deleteMutation.mutateAsync({ dongleId: dongleId.value, routeId: routeId.value })
    router.replace({ name: 'device-routes', params: { dongleId: dongleId.value } })
  } catch {
    actionError.value = 'Could not delete route.'
  }
}

function safeFileUrl(url: string): string | undefined {
  return isSafeHttpUrl(url, import.meta.env.DEV) ? url : undefined
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top bar -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1">
        <Button
          variant="ghost"
          size="sm"
          class="-ml-2 mb-1 text-muted-foreground"
          @click="router.push({ name: 'device-routes', params: { dongleId } })"
        >
          <ArrowLeft class="h-4 w-4" />
          <span>Back to drives</span>
        </Button>
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl font-semibold tracking-tight sm:text-2xl tabular-nums">
            {{ routeData ? formatRouteDateTime(routeData.start_time) : routeId }}
          </h1>
          <Badge v-if="isPreserved" variant="warning">
            <Bookmark class="h-3 w-3" />
            Preserved
          </Badge>
        </div>
        <p class="font-mono text-xs text-muted-foreground">
          {{ routeName }}
          <span v-if="routeData" class="mx-1.5">·</span>
          <span v-if="routeData" class="font-sans tabular-nums">
            {{ formatDistanceFromMiles(routeData.length, prefs.units) }}
          </span>
        </p>
      </div>

      <!-- Actions -->
      <div class="flex flex-wrap items-center gap-2">
        <Button
          v-if="isOwner"
          variant="outline"
          size="sm"
          :disabled="preserveMutation.isPending.value"
          @click="handlePreserve"
        >
          <Bookmark :class="['h-4 w-4', isPreserved ? 'fill-amber-400 text-amber-400' : '']" />
          <span>{{ isPreserved ? 'Preserved' : 'Preserve' }}</span>
        </Button>
        <Button variant="outline" size="sm" :disabled="shareMutation.isPending.value" @click="handleShare">
          <Check v-if="shareCopied" class="h-4 w-4" />
          <Share2 v-else class="h-4 w-4" />
          <span>{{ shareCopied ? 'Copied' : 'Share' }}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="router.push({ name: 'route-qlog', params: { dongleId, routeId } })"
        >
          <FileCode2 class="h-4 w-4" />
          <span>Qlog</span>
        </Button>
        <Button v-if="downloadUrl" as-child variant="outline" size="sm">
          <a :href="downloadUrl" target="_blank" rel="noopener noreferrer">
            <Download class="h-4 w-4" />
            <span>MP4</span>
          </a>
        </Button>
        <Button
          v-if="isOwner"
          variant="destructive"
          size="sm"
          @click="deleteDialogOpen = true"
        >
          <Trash2 class="h-4 w-4" />
          <span>Delete</span>
        </Button>
      </div>
    </div>

    <p v-if="actionError" class="text-sm text-destructive">
      {{ actionError }}
    </p>

    <div v-if="isLoading" class="space-y-4">
      <Skeleton class="aspect-video w-full rounded-xl" />
      <Skeleton class="h-12 w-full rounded-lg" />
    </div>

    <Card v-else-if="isError">
      <CardHeader>
        <CardTitle>Route not found</CardTitle>
        <CardDescription>This route may have been deleted or you may not have access.</CardDescription>
      </CardHeader>
    </Card>

    <template v-else>
      <!-- Synchronized triad: Video + Timeline + Map -->
      <div class="grid gap-4 lg:grid-cols-3">
        <div class="space-y-3 lg:col-span-2">
          <RoutePlayer
            :src="hlsUrl"
            :seek-to="seekTarget"
            @timeupdate="handleTimeUpdate"
            @durationchange="(d) => (playerDurationSec = d)"
          />
          <RouteTimeline
            :dongle-id="dongleId"
            :route-id="routeId"
            :duration-sec="durationSec"
            :current-time-sec="currentTimeSec"
            :events="events"
            @seek="handleSeek"
          />
        </div>

        <div class="flex flex-col gap-3">
          <div class="h-[280px] lg:h-full lg:min-h-[360px]">
            <MapView
              :coords="coords"
              :current-time-sec="currentTimeSec"
              @seek="handleSeek"
            />
          </div>
        </div>
      </div>

      <!-- Collapsible Segments & Raw Files -->
      <Card>
        <CardHeader class="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle class="text-base">Segments & Raw Files</CardTitle>
            <CardDescription>
              {{ segmentNumbers.length }} segment(s)
              <span v-if="routeData?.vin"> · VIN: {{ routeData.vin }}</span>
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" @click="showFiles = !showFiles">
            <span>{{ showFiles ? 'Hide' : 'Show' }}</span>
            <ChevronUp v-if="showFiles" class="h-4 w-4" />
            <ChevronDown v-else class="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent v-if="showFiles" class="space-y-4 text-sm">
          <div v-if="files" class="grid gap-4 sm:grid-cols-2">
            <div v-for="[group, urls] in Object.entries(files)" :key="group">
              <p class="mb-1.5 font-mono text-xs font-medium uppercase text-muted-foreground">
                {{ group }} ({{ Array.isArray(urls) ? urls.length : 0 }})
              </p>
              <ul v-if="Array.isArray(urls) && urls.length" class="max-h-40 space-y-1 overflow-y-auto">
                <li v-for="(u, i) in urls" :key="`${group}-${i}`">
                  <a
                    v-if="safeFileUrl(String(u))"
                    :href="safeFileUrl(String(u))"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="font-mono text-xs text-primary hover:underline"
                  >
                    Segment {{ i }}
                  </a>
                </li>
              </ul>
              <p v-else class="text-xs text-muted-foreground">None uploaded</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </template>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete route?"
      description="This will permanently delete this route and its stored camera/log objects. This action cannot be undone."
      confirm-label="Delete route"
      destructive
      @confirm="confirmDelete"
    />
  </div>
</template>
