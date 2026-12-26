<script setup lang="ts">
import { computed, reactive } from 'vue'
import { getSegmentDataUrl } from '@/lib/route'

const props = withDefaults(
  defineProps<{
    dongleId: string
    routeId: string
    segmentCount: number
    maxSegments?: number
  }>(),
  {
    maxSegments: 60,
  },
)

const emit = defineEmits<{
  segmentError: [seg: number]
}>()

const brokenSegments = reactive(new Set<number>())

const items = computed(() => {
  const total = Math.max(0, Math.floor(props.segmentCount))
  if (total === 0) return []
  const cap = Math.max(1, props.maxSegments)
  const step = Math.max(1, Math.ceil(total / cap))
  const list: { seg: number; url: string }[] = []
  for (let seg = 0; seg < total; seg += step) {
    list.push({
      seg,
      url: getSegmentDataUrl(props.dongleId, props.routeId, seg, 'sprite.jpg'),
    })
  }
  return list
})

function onError(seg: number) {
  brokenSegments.add(seg)
  emit('segmentError', seg)
}
</script>

<template>
  <div class="relative flex h-12 w-full overflow-hidden bg-zinc-950">
    <div
      v-for="item in items"
      :key="item.seg"
      class="relative h-full min-w-0 flex-1 overflow-hidden border-r border-zinc-900/40 bg-zinc-950 bg-left bg-repeat-x last:border-r-0"
      :style="
        item.url && !brokenSegments.has(item.seg)
          ? {
            backgroundImage: `url(${item.url})`,
            backgroundSize: 'auto 100%',
          }
          : undefined
      "
    >
      <!-- Hidden img only to trigger @error cleanly if a segment sprite is missing -->
      <img
        v-if="item.url && !brokenSegments.has(item.seg)"
        :src="item.url"
        loading="lazy"
        alt=""
        class="pointer-events-none h-0 w-0 opacity-0"
        @error="onError(item.seg)"
      />
    </div>
  </div>
</template>
