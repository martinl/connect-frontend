<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import RouteSpriteStrip from '@/components/RouteSpriteStrip.vue'
import type { TimelineEvent } from '@/api/queries/routes'
import { formatPlaybackTime, getSegmentDataUrl } from '@/lib/route'

const TILE_WIDTH = 128
const TILE_HEIGHT = 80

const props = defineProps<{
  dongleId: string
  routeId: string
  durationSec: number
  currentTimeSec: number
  events?: TimelineEvent[]
}>()

const emit = defineEmits<{
  seek: [timeSec: number]
}>()

const barEl = ref<HTMLElement | null>(null)
const hoverRatio = ref<number | null>(null)
const brokenSegments = reactive(new Set<number>())
const tileCounts = reactive<Record<number, number>>({})

const safeDuration = computed(() => Math.max(1, props.durationSec))
const progressPct = computed(() =>
  Math.max(0, Math.min(100, (props.currentTimeSec / safeDuration.value) * 100)),
)

const segmentCount = computed(() => Math.max(1, Math.ceil(safeDuration.value / 60)))

const hoverTimeSec = computed(() =>
  hoverRatio.value === null ? 0 : hoverRatio.value * safeDuration.value,
)

const hoverSegment = computed(() => Math.max(0, Math.floor(hoverTimeSec.value / 60)))

const hoverSpriteUrl = computed(() =>
  getSegmentDataUrl(props.dongleId, props.routeId, hoverSegment.value, 'sprite.jpg'),
)

const hoverTileCount = computed(() => tileCounts[hoverSegment.value] || 12)

const hoverTileIndex = computed(() => {
  const segStart = hoverSegment.value * 60
  const segEnd = Math.min(safeDuration.value, segStart + 60)
  const segDur = Math.max(1, segEnd - segStart)
  const fraction = Math.max(0, Math.min(1, (hoverTimeSec.value - segStart) / segDur))
  return Math.min(hoverTileCount.value - 1, Math.floor(fraction * hoverTileCount.value))
})

function onHoverSpriteLoad(e: Event, seg: number) {
  const img = e.target as HTMLImageElement | null
  if (!img || !img.naturalWidth) return
  const count = Math.round(img.naturalWidth / TILE_WIDTH)
  if (count > 0) tileCounts[seg] = count
}

interface StateSpan {
  startPct: number
  widthPct: number
  colorClass: string
  label: string
}

function stateSpanColor(state: string): string {
  const s = state.toLowerCase()
  if (s === 'enabled' || s === 'engaged') return 'bg-emerald-500/85'
  if (s === 'overriding' || s === 'user_flag') return 'bg-sky-500/85'
  if (s === 'preenabled' || s === 'pre_enabled') return 'bg-teal-400/80'
  if (s === 'softdisabling' || s === 'soft_disabling') return 'bg-amber-400/90'
  return ''
}

const stateSpans = computed<StateSpan[]>(() => {
  const list = (props.events ?? []).filter(
    (ev) => ev.type.toLowerCase() === 'state' || ev.type.toLowerCase().includes('engage'),
  )
  const spans: StateSpan[] = []
  for (let i = 0; i < list.length; i++) {
    const ev = list[i]
    const stateName = ev.state ?? (ev.type.toLowerCase().includes('disengage') ? 'disabled' : 'enabled')
    const colorClass = stateSpanColor(stateName)
    if (!colorClass) continue
    const startSec = Math.max(0, ev.timeSec)
    const nextStart = i + 1 < list.length ? list[i + 1].timeSec : safeDuration.value
    const endSec = Math.min(safeDuration.value, Math.max(startSec, ev.endTimeSec ?? nextStart))
    const startPct = (startSec / safeDuration.value) * 100
    const widthPct = Math.max(0.4, ((endSec - startSec) / safeDuration.value) * 100)
    spans.push({ startPct, widthPct, colorClass, label: stateName })
  }
  return spans
})

const pointEvents = computed(() =>
  (props.events ?? []).filter(
    (ev) => ev.type.toLowerCase() !== 'state' && !ev.type.toLowerCase().includes('engage'),
  ),
)

function eventColor(type: string): string {
  const t = type.toLowerCase()
  if (t.includes('alert') || t.includes('warning')) return 'bg-amber-400'
  return 'bg-sky-400'
}

function ratioFromPointer(e: PointerEvent | MouseEvent): number {
  const el = barEl.value
  if (!el) return 0
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0) return 0
  return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
}

function onPointerMove(e: PointerEvent) {
  hoverRatio.value = ratioFromPointer(e)
}

function onPointerLeave() {
  hoverRatio.value = null
}

function onClick(e: MouseEvent) {
  emit('seek', ratioFromPointer(e) * safeDuration.value)
}

function markBroken(seg: number) {
  brokenSegments.add(seg)
}
</script>

<template>
  <div class="space-y-2">
    <div
      ref="barEl"
      role="slider"
      tabindex="0"
      aria-label="Route timeline"
      :aria-valuemin="0"
      :aria-valuemax="Math.round(safeDuration)"
      :aria-valuenow="Math.round(currentTimeSec)"
      class="relative cursor-pointer select-none"
      @pointermove="onPointerMove"
      @pointerleave="onPointerLeave"
      @click="onClick"
    >
      <!-- Thumbnail sprite strip (full route scaled across bar) -->
      <div class="overflow-hidden rounded-t-md border border-b-0">
        <RouteSpriteStrip
          :dongle-id="dongleId"
          :route-id="routeId"
          :segment-count="segmentCount"
          :max-segments="60"
          @segment-error="markBroken"
        />
      </div>

      <!-- Engaged / state span bar -->
      <div class="relative h-2.5 w-full overflow-hidden rounded-b-md border border-t-0 bg-secondary">
        <div
          v-for="(span, idx) in stateSpans"
          :key="`span-${idx}`"
          :title="span.label"
          :class="['absolute top-0 h-full', span.colorClass]"
          :style="{ left: `${span.startPct}%`, width: `${span.widthPct}%` }"
        />

        <!-- Alert / other point event markers -->
        <button
          v-for="(ev, idx) in pointEvents"
          :key="`${ev.type}-${idx}`"
          type="button"
          :title="`${ev.type} @ ${formatPlaybackTime(ev.timeSec)}`"
          :aria-label="`Seek to ${ev.type} at ${formatPlaybackTime(ev.timeSec)}`"
          :class="[
            'absolute top-0 h-full w-1 -translate-x-1/2 opacity-90 hover:opacity-100',
            eventColor(ev.type),
          ]"
          :style="{ left: `${Math.max(0, Math.min(100, (ev.timeSec / safeDuration) * 100))}%` }"
          @click.stop="emit('seek', ev.timeSec)"
        />
      </div>

      <!-- Playback cursor line across sprite strip + state bar -->
      <div
        class="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 -translate-x-1/2 bg-white shadow"
        :style="{ left: `${progressPct}%` }"
      />

      <!-- Sprite hover preview (exact native 128x80 tile sizing & real tileCount) -->
      <div
        v-if="hoverRatio !== null"
        class="pointer-events-none absolute bottom-16 z-20 -translate-x-1/2 overflow-hidden rounded-md border bg-card shadow-lg"
        :style="{ left: `${Math.max(10, Math.min(90, hoverRatio * 100))}%` }"
      >
        <div
          v-if="hoverSpriteUrl && !brokenSegments.has(hoverSegment)"
          class="relative overflow-hidden bg-black"
          :style="{ width: `${TILE_WIDTH}px`, height: `${TILE_HEIGHT}px` }"
        >
          <img
            :src="hoverSpriteUrl"
            alt=""
            class="absolute top-0 left-0 max-w-none"
            :style="{
              width: `${hoverTileCount * TILE_WIDTH}px`,
              height: `${TILE_HEIGHT}px`,
              transform: `translateX(-${hoverTileIndex * TILE_WIDTH}px)`,
            }"
            @load="onHoverSpriteLoad($event, hoverSegment)"
            @error="markBroken(hoverSegment)"
          />
        </div>
        <div class="px-2 py-1 text-center font-mono text-[11px] text-foreground tabular-nums">
          {{ formatPlaybackTime(hoverTimeSec) }}
        </div>
      </div>
    </div>

    <!-- Compact legend -->
    <div v-if="events?.length" class="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
      <span class="flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-emerald-500" />
        Engaged
      </span>
      <span class="flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-sky-500" />
        Overriding / other
      </span>
      <span class="flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-amber-400" />
        Alert / soft disabling
      </span>
    </div>
  </div>
</template>
