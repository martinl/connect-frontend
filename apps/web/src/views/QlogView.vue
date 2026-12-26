<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useRouteQlogQuery } from '@/api/queries/ops'
import { useRouteQuery } from '@/api/queries/routes'
import { buildRouteName } from '@/lib/route'

const route = useRoute()
const router = useRouter()

const dongleId = computed(() => String(route.params.dongleId || ''))
const routeId = computed(() => String(route.params.routeId || ''))
const routeName = computed(() => buildRouteName(dongleId.value, routeId.value))

const { data: routeData } = useRouteQuery(routeName)

const segment = computed(() => {
  const n = Number(route.query.seg)
  return Number.isInteger(n) && n >= 0 ? n : 0
})

const eventFilter = computed(() => (typeof route.query.event === 'string' ? route.query.event : ''))
const offset = computed(() => {
  const n = Number(route.query.offset)
  return Number.isInteger(n) && n >= 0 ? n : 0
})
const limit = 50

const eventInput = ref(eventFilter.value)
const expandedIndex = ref<number | null>(null)

const { data: qlog, isLoading, isError, error, refetch } = useRouteQlogQuery(
  routeName,
  segment,
  eventFilter,
  limit,
  offset,
)

const maxSegment = computed(() =>
  Math.max(0, routeData.value?.maxqlog ?? routeData.value?.maxcamera ?? 0),
)

const eventCounts = computed<Record<string, number>>(() => {
  const raw = qlog.value?.event_counts
  return raw && typeof raw === 'object' ? (raw as Record<string, number>) : {}
})

const eventsList = computed<Array<Record<string, unknown>>>(() => {
  const raw = qlog.value?.events
  return Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : []
})

function updateQuery(patch: { seg?: number; event?: string; offset?: number }) {
  expandedIndex.value = null
  const next: Record<string, string | undefined> = {
    seg: String(patch.seg ?? segment.value),
    offset: String(patch.offset ?? 0),
    event: (patch.event ?? eventFilter.value) || undefined,
  }
  router.replace({ query: next })
}

function applyEventFilter() {
  updateQuery({ event: eventInput.value.trim(), offset: 0 })
}

function selectEventChip(name: string) {
  const next = eventFilter.value === name ? '' : name
  eventInput.value = next
  updateQuery({ event: next, offset: 0 })
}

function formatPayload(ev: Record<string, unknown>): string {
  const text = typeof ev.text === 'string' ? ev.text : JSON.stringify(ev, null, 2)
  return text.length > 64 * 1024 ? `${text.slice(0, 64 * 1024)}\n… (truncated)` : text
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="space-y-1">
        <Button
          variant="ghost"
          size="sm"
          class="-ml-2 mb-1 text-muted-foreground"
          @click="router.push({ name: 'route-detail', params: { dongleId, routeId } })"
        >
          <ArrowLeft class="h-4 w-4" />
          <span>Back to route</span>
        </Button>
        <h1 class="text-2xl font-semibold tracking-tight">Qlog Inspector</h1>
        <p class="font-mono text-xs text-muted-foreground">{{ routeName }}</p>
      </div>

      <!-- Controls -->
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1 rounded-md border bg-card px-2 py-1 text-xs">
          <span class="text-muted-foreground">Segment</span>
          <Button
            variant="ghost"
            size="icon"
            class="h-7 w-7"
            :disabled="segment <= 0"
            aria-label="Previous segment"
            @click="updateQuery({ seg: segment - 1, offset: 0 })"
          >
            <ChevronLeft class="h-3.5 w-3.5" />
          </Button>
          <span class="min-w-6 text-center font-mono tabular-nums">{{ segment }}</span>
          <Button
            variant="ghost"
            size="icon"
            class="h-7 w-7"
            :disabled="maxSegment > 0 && segment >= maxSegment"
            aria-label="Next segment"
            @click="updateQuery({ seg: segment + 1, offset: 0 })"
          >
            <ChevronRight class="h-3.5 w-3.5" />
          </Button>
        </div>

        <form class="flex items-center gap-1.5" @submit.prevent="applyEventFilter">
          <Input
            v-model="eventInput"
            placeholder="Filter event type…"
            class="h-9 w-48 font-mono text-xs"
            aria-label="Filter event type"
          />
          <Button type="submit" size="sm" variant="secondary">Filter</Button>
        </form>
      </div>
    </div>

    <!-- Event count chips -->
    <div v-if="Object.keys(eventCounts).length" class="flex flex-wrap gap-1.5">
      <button
        v-for="[name, count] in Object.entries(eventCounts)"
        :key="name"
        type="button"
        class="cursor-pointer"
        @click="selectEventChip(name)"
      >
        <Badge :variant="eventFilter === name ? 'default' : 'outline'" class="font-mono text-[11px]">
          {{ name }} · {{ count }}
        </Badge>
      </button>
    </div>

    <div v-if="isLoading" class="space-y-2">
      <Skeleton v-for="i in 6" :key="i" class="h-12 w-full" />
    </div>

    <Card v-else-if="isError">
      <CardHeader>
        <CardTitle>Unable to inspect qlog</CardTitle>
        <CardDescription>{{ error instanceof Error ? error.message : 'Request failed.' }}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button size="sm" variant="secondary" @click="refetch()">
          <RotateCcw class="h-3.5 w-3.5" />
          <span>Retry</span>
        </Button>
      </CardContent>
    </Card>

    <Card v-else-if="!eventsList.length">
      <CardHeader>
        <CardTitle>No events found</CardTitle>
        <CardDescription>
          Try another segment or clear the event filter.
        </CardDescription>
      </CardHeader>
    </Card>

    <template v-else>
      <div v-if="qlog?.truncated_stream" class="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
        Stream was truncated by the server; filter by event type to narrow results.
      </div>

      <div class="space-y-2">
        <Card
          v-for="(ev, idx) in eventsList"
          :key="`${segment}-${offset}-${idx}`"
          class="cursor-pointer overflow-hidden"
          @click="expandedIndex = expandedIndex === idx ? null : idx"
        >
          <CardContent class="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
            <div class="flex items-center gap-2 font-mono">
              <span class="text-muted-foreground tabular-nums">#{{ ev.index ?? offset + idx }}</span>
              <Badge variant="secondary" class="font-mono text-[11px]">
                {{ ev.type || 'event' }}
              </Badge>
            </div>
            <span class="font-mono text-muted-foreground tabular-nums">
              {{ ev.log_mono_time ?? '' }}
            </span>
          </CardContent>
          <div v-if="expandedIndex === idx" class="border-t bg-muted/40 p-3">
            <pre class="max-h-80 overflow-auto font-mono text-[11px] whitespace-pre-wrap break-all">{{ formatPayload(ev) }}</pre>
          </div>
        </Card>
      </div>

      <!-- Pagination -->
      <div class="flex items-center justify-between">
        <Button
          size="sm"
          variant="outline"
          :disabled="offset <= 0"
          @click="updateQuery({ offset: Math.max(0, offset - limit) })"
        >
          <ChevronLeft class="h-4 w-4" />
          <span>Previous</span>
        </Button>
        <span class="font-mono text-xs text-muted-foreground tabular-nums">
          Offset {{ offset }}
        </span>
        <Button
          size="sm"
          variant="outline"
          :disabled="eventsList.length < limit"
          @click="updateQuery({ offset: offset + limit })"
        >
          <span>Next</span>
          <ChevronRight class="h-4 w-4" />
        </Button>
      </div>
    </template>
  </div>
</template>
