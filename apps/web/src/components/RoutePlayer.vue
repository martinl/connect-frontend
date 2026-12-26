<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type Hls from 'hls.js'
import {
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth'
import { formatPlaybackTime } from '@/lib/route'

const props = defineProps<{
  src: string
  seekTo?: number | null
}>()

const emit = defineEmits<{
  timeupdate: [seconds: number]
  durationchange: [seconds: number]
}>()

const auth = useAuthStore()
const containerEl = ref<HTMLElement | null>(null)
const videoEl = ref<HTMLVideoElement | null>(null)

const isPlaying = ref(false)
const isMuted = ref(true)
const isBuffering = ref(true)
const currentTime = ref(0)
const duration = ref(0)
const playbackRate = ref(1)
const errorMsg = ref<string | null>(null)

const isNativeHls = ref(false)
const availableSpeeds = ref<number[]>([0.5, 1, 1.5, 2, 4])
let hlsInstance: Hls | null = null

async function initPlayer() {
  const video = videoEl.value
  if (!video || !props.src) return
  destroyPlayer()
  errorMsg.value = null
  isBuffering.value = true

  try {
    const HlsMod = await import('hls.js')
    const HlsCtor = HlsMod.default
    if (HlsCtor.isSupported()) {
      isNativeHls.value = false
      availableSpeeds.value = [0.5, 1, 1.5, 2, 4]
      hlsInstance = new HlsCtor({
        xhrSetup: (xhr) => {
          xhr.withCredentials = true
          if (auth.token) {
            xhr.setRequestHeader('Authorization', `JWT ${auth.token}`)
          }
        },
      })
      hlsInstance.on(HlsCtor.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          isBuffering.value = false
          errorMsg.value =
            data.type === HlsCtor.ErrorTypes.NETWORK_ERROR
              ? 'Stream unavailable or network error. The camera segment may not be uploaded yet.'
              : 'Playback error while decoding video.'
        }
      })
      hlsInstance.loadSource(props.src)
      hlsInstance.attachMedia(video)
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari native HLS speed cap (rewrite-plan.md)
      isNativeHls.value = true
      availableSpeeds.value = [1, 2]
      if (!availableSpeeds.value.includes(playbackRate.value)) playbackRate.value = 1
      video.src = props.src
    } else {
      isBuffering.value = false
      errorMsg.value = 'This browser does not support HLS video playback.'
    }
  } catch {
    isBuffering.value = false
    errorMsg.value = 'Failed to initialize video player.'
  }
}

function destroyPlayer() {
  if (hlsInstance) {
    hlsInstance.destroy()
    hlsInstance = null
  }
}

function togglePlay() {
  const video = videoEl.value
  if (!video) return
  if (video.paused) {
    video.play().catch(() => {})
  } else {
    video.pause()
  }
}

function toggleMute() {
  const video = videoEl.value
  if (!video) return
  video.muted = !video.muted
  isMuted.value = video.muted
}

function cycleSpeed() {
  const video = videoEl.value
  if (!video) return
  const list = availableSpeeds.value
  const nextIdx = (list.indexOf(playbackRate.value) + 1) % list.length
  playbackRate.value = list[nextIdx]
  video.playbackRate = playbackRate.value
}

function skip(deltaSec: number) {
  const video = videoEl.value
  if (!video) return
  video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + deltaSec))
}

function toggleFullscreen() {
  const el = containerEl.value
  if (!el) return
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  } else {
    el.requestFullscreen().catch(() => {})
  }
}

function onKeydown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
  if (e.code === 'Space') {
    e.preventDefault()
    togglePlay()
  } else if (e.code === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
    skip(-10)
  } else if (e.code === 'ArrowRight' || e.key.toLowerCase() === 'l') {
    skip(10)
  } else if (e.key.toLowerCase() === 'm') {
    toggleMute()
  } else if (e.key.toLowerCase() === 'f') {
    toggleFullscreen()
  }
}

function onTimeUpdate() {
  const t = videoEl.value?.currentTime ?? 0
  currentTime.value = t
  emit('timeupdate', t)
}

function onLoadedMetadata() {
  const d = videoEl.value?.duration ?? 0
  if (Number.isFinite(d) && d > 0) {
    duration.value = d
    emit('durationchange', d)
  }
  isBuffering.value = false
  if (typeof props.seekTo === 'number' && props.seekTo > 0 && videoEl.value) {
    videoEl.value.currentTime = props.seekTo
  }
}

watch(
  () => props.src,
  () => initPlayer(),
)

watch(
  () => props.seekTo,
  (target) => {
    if (typeof target !== 'number' || !videoEl.value) return
    if (Math.abs(videoEl.value.currentTime - target) > 0.75) {
      videoEl.value.currentTime = target
    }
  },
)

onMounted(() => {
  initPlayer()
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  destroyPlayer()
})
</script>

<template>
  <div ref="containerEl" class="overflow-hidden rounded-xl border bg-black">
    <!-- Fixed 16:9 container to prevent layout shift (CLS) -->
    <div class="relative aspect-video w-full bg-black">
      <video
        ref="videoEl"
        class="h-full w-full cursor-pointer object-contain"
        crossorigin="use-credentials"
        playsinline
        muted
        @click="togglePlay"
        @play="isPlaying = true"
        @pause="isPlaying = false"
        @waiting="isBuffering = true"
        @canplay="isBuffering = false"
        @timeupdate="onTimeUpdate"
        @loadedmetadata="onLoadedMetadata"
      />

      <div
        v-if="isBuffering && !errorMsg"
        class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 text-xs text-zinc-300"
      >
        Loading stream…
      </div>

      <div
        v-if="errorMsg"
        class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/95 p-6 text-center"
      >
        <p class="max-w-sm text-sm text-zinc-300">{{ errorMsg }}</p>
        <Button size="sm" variant="secondary" @click="initPlayer">
          <RotateCcw class="h-3.5 w-3.5" />
          <span>Retry</span>
        </Button>
      </div>
    </div>

    <!-- Controls bar -->
    <div class="flex items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950 px-3 py-2 text-zinc-100">
      <div class="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          class="h-9 w-9 text-zinc-100 hover:bg-zinc-800 hover:text-white"
          :aria-label="isPlaying ? 'Pause' : 'Play'"
          @click="togglePlay"
        >
          <Pause v-if="isPlaying" class="h-4 w-4" />
          <Play v-else class="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class="h-9 w-9 text-zinc-100 hover:bg-zinc-800 hover:text-white"
          :aria-label="isMuted ? 'Unmute' : 'Mute'"
          @click="toggleMute"
        >
          <VolumeX v-if="isMuted" class="h-4 w-4" />
          <Volume2 v-else class="h-4 w-4" />
        </Button>
        <span class="ml-1 font-mono text-xs text-zinc-300 tabular-nums">
          {{ formatPlaybackTime(currentTime) }} / {{ formatPlaybackTime(duration) }}
        </span>
      </div>

      <div class="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          class="h-8 px-2 font-mono text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white tabular-nums"
          aria-label="Change playback speed"
          @click="cycleSpeed"
        >
          {{ playbackRate }}x
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class="h-9 w-9 text-zinc-100 hover:bg-zinc-800 hover:text-white"
          aria-label="Toggle fullscreen"
          @click="toggleFullscreen"
        >
          <Maximize2 class="h-4 w-4" />
        </Button>
      </div>
    </div>
  </div>
</template>
