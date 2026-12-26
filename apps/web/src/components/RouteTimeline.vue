<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TimelineEvent } from '@/api/queries/routes'
import { formatPlaybackTime, getSegmentDataUrl } from '@/lib/route'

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
const spriteError = ref(false)

const safeDuration = computed(() => Math.max(1, props.durationSec))
const progressPct = computed(() =>
  Math.max(0, Math.min(100, (props.currentTimeSec / safeDuration.value) * 100)),
)

const hoverTimeSec = computed(() =>
  hoverRatio.value === null ? 0 : hoverRatio.value * safeDuration.value,
)

const hoverSegment = computed(() => Math.max(0, Math.floor(hoverTimeSec.value / 60)))

const hoverSpriteUrl = computed(() =>
  getSegmentDataUrl(props.dongleId, props.routeId, hoverSegment.value, 'sprite.jpg'),
)

const hoverFrameOffsetPct = computed(() => {
  const secInSeg = hoverTimeSec.value % 60
  const frameIndex = Math.min(11, Math.floor(secInSeg / 5))
  return (frameIndex / 11) * 100
})

function eventColor(type: string): string {
  const t = type.toLowerCase()
  if (t.includes('alert') || t.includes('warning') || t.includes('disengage')) return 'bg-amber-400'
  if (t.includes('engage') || t.includes('state')) return 'bg-emerald-400'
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
  spriteError.value = false
  hoverRatio.value = ratioFromPointer(e)
}

function onPointerLeave() {
  hoverRatio.value = null
}

function onClick(e: MouseEvent) {
  emit('seek', ratioFromPointer(e) * safeDuration.value)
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
      class="relative flex h-11 cursor-pointer items-center select-none"
      @pointermove="onPointerMove"
      @pointerleave="onPointerLeave"
      @click="onClick"
    >
      <!-- Track -->
      <div class="relative h-2.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          class="h-full bg-primary transition-[width] duration-75"
          :style="{ width: `${progressPct}%` }"
        />
        <!-- Event markers -->
        <button
          v-for="(ev, idx) in events || []"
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

      <!-- Thumb -->
      <div
        class="pointer-events-none absolute h-4 w-4 -translate-x-1/2 rounded-full border-2 border-background bg-primary shadow"
        :style="{ left: `${progressPct}%` }"
      />

      <!-- Sprite hover preview -->
      <div
        v-if="hoverRatio !== null"
        class="pointer-events-none absolute bottom-12 z-20 -translate-x-1/2 overflow-hidden rounded-md border bg-card shadow-lg"
        :style="{ left: `${Math.max(10, Math.min(90, hoverRatio * 100))}%` }"
      >
        <div
          v-if="hoverSpriteUrl && !spriteError"
          class="h-16 w-28 bg-cover bg-no-repeat"
          :style="{
            backgroundImage: `url(${hoverSpriteUrl})`,
            backgroundPosition: `${hoverFrameOffsetPct}% 0%`,
            backgroundSize: '1200% 100%',
          }"
        />
        <div class="px-2 py-1 text-center font-mono text-[11px] text-foreground tabular-nums">
          {{ formatPlaybackTime(hoverTimeSec) }}
        </div>
      </div>
    </div>

    <!-- Compact legend -->
    <div v-if="events?.length" class="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
      <span class="flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-emerald-400" />
        Engaged / state
      </span>
      <span class="flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-amber-400" />
        Alert / disengage
      </span>
      <span class="flex items-center gap-1">
        <span class="h-2 w-2 rounded-full bg-sky-400" />
        Other event
      </span>
    </div>
  </div>
</template>
