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
      class="relative h-full min-w-0 flex-1 overflow-hidden border-r border-zinc-900/50 last:border-r-0"
    >
      <img
        v-if="item.url && !brokenSegments.has(item.seg)"
        :src="item.url"
        loading="lazy"
        draggable="false"
        alt=""
        class="h-full w-full object-cover object-left"
        @error="onError(item.seg)"
      />
    </div>
  </div>
</template>
