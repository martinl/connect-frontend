<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl'
import { usePreferencesStore } from '@/stores/preferences'
import { findNearestCoord, type RouteCoordPoint } from '@/lib/route'

const props = withDefaults(
  defineProps<{
    center?: { lat: number; lng: number } | null
    coords?: RouteCoordPoint[]
    currentTimeSec?: number
    interactive?: boolean
  }>(),
  {
    center: null,
    coords: () => [],
    currentTimeSec: 0,
    interactive: true,
  },
)

const emit = defineEmits<{
  seek: [timeSec: number]
}>()

const prefs = usePreferencesStore()
const containerEl = ref<HTMLElement | null>(null)
const mapReady = ref(false)
const loadError = ref<string | null>(null)

let maplibre: typeof import('maplibre-gl') | null = null
let map: MapLibreMap | null = null
let pinMarker: Marker | null = null
let cursorMarker: Marker | null = null

const ROUTE_SOURCE_ID = 'connect-route-line'
const ROUTE_LAYER_ID = 'connect-route-line-layer'

function syncRouteLayer() {
  if (!map || !map.isStyleLoaded()) return
  const lineCoords = props.coords.map((p) => [p.lng, p.lat] as [number, number])
  const geojson = {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: lineCoords,
    },
  }

  const existing = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined
  if (existing) {
    existing.setData(geojson)
  } else if (lineCoords.length > 1) {
    map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data: geojson })
    map.addLayer({
      id: ROUTE_LAYER_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': prefs.isDark ? '#22c55e' : '#16a34a',
        'line-width': 4,
        'line-opacity': 0.9,
      },
    })
  }

  if (lineCoords.length > 1 && maplibre) {
    const bounds = new maplibre.LngLatBounds(lineCoords[0], lineCoords[0])
    for (const c of lineCoords) bounds.extend(c)
    map.fitBounds(bounds, { padding: 40, maxZoom: 15, duration: 0 })
  }
}

function syncMarkers() {
  if (!map || !maplibre) return

  // Static parked location pin (used when no route polyline)
  if (!props.coords.length && props.center) {
    if (!pinMarker) {
      const el = document.createElement('div')
      el.className = 'h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500 shadow'
      pinMarker = new maplibre.Marker({ element: el })
    }
    pinMarker.setLngLat([props.center.lng, props.center.lat]).addTo(map)
  } else if (pinMarker) {
    pinMarker.remove()
  }

  // Animated playback cursor on route polyline
  const active = props.coords.length ? findNearestCoord(props.coords, props.currentTimeSec) : null
  if (active) {
    if (!cursorMarker) {
      const el = document.createElement('div')
      el.className = 'h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-md'
      cursorMarker = new maplibre.Marker({ element: el })
    }
    cursorMarker.setLngLat([active.lng, active.lat]).addTo(map)
  } else if (cursorMarker) {
    cursorMarker.remove()
  }
}

function handleMapClick(e: { lngLat: { lng: number; lat: number } }) {
  if (!props.coords.length) return
  let best = props.coords[0]
  let bestDist = Number.POSITIVE_INFINITY
  for (const p of props.coords) {
    const dLat = p.lat - e.lngLat.lat
    const dLng = p.lng - e.lngLat.lng
    const d = dLat * dLat + dLng * dLng
    if (d < bestDist) {
      bestDist = d
      best = p
    }
  }
  emit('seek', best.t)
}

onMounted(async () => {
  if (!containerEl.value) return
  try {
    await import('maplibre-gl/dist/maplibre-gl.css')
    maplibre = await import('maplibre-gl')

    const initialCenter: [number, number] = props.coords.length
      ? [props.coords[0].lng, props.coords[0].lat]
      : props.center
        ? [props.center.lng, props.center.lat]
        : [0, 0]

    map = new maplibre.Map({
      container: containerEl.value,
      style: prefs.mapStyleUrl,
      center: initialCenter,
      zoom: props.center && !props.coords.length ? 13 : 2,
      interactive: props.interactive,
      attributionControl: { compact: true },
    })

    map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right')
    map.on('style.load', () => {
      syncRouteLayer()
      syncMarkers()
    })
    map.on('load', () => {
      mapReady.value = true
      syncRouteLayer()
      syncMarkers()
    })
    map.on('click', handleMapClick)
  } catch {
    loadError.value = 'Unable to load map renderer.'
  }
})

watch(
  () => prefs.mapStyleUrl,
  (nextStyle) => {
    if (map) {
      map.setStyle(nextStyle)
    }
  },
)

watch(
  () => props.coords,
  () => {
    syncRouteLayer()
    syncMarkers()
  },
)

watch(
  () => props.center,
  (next) => {
    if (map && next && !props.coords.length) {
      map.jumpTo({ center: [next.lng, next.lat], zoom: 13 })
    }
    syncMarkers()
  },
)

watch(
  () => props.currentTimeSec,
  () => syncMarkers(),
)

onBeforeUnmount(() => {
  pinMarker?.remove()
  cursorMarker?.remove()
  map?.remove()
  map = null
})
</script>

<template>
  <div class="relative h-full min-h-[240px] w-full overflow-hidden rounded-lg border bg-muted">
    <div ref="containerEl" class="h-full w-full" />
    <div
      v-if="loadError"
      class="absolute inset-0 flex items-center justify-center bg-card/90 p-4 text-center text-sm text-muted-foreground"
    >
      {{ loadError }}
    </div>
  </div>
</template>
