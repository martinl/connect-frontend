import { apiBaseUrl } from '@/api/client'
import { isSafeHttpUrl } from '@/lib/validation'

export interface ParsedRouteName {
  dongleId: string
  routeId: string
  fullname: string
}

export interface RouteCoordPoint {
  t: number
  lat: number
  lng: number
  speed?: number
  dist?: number
}

export interface RouteEventItem {
  time: number
  offset_millis?: number
  route_offset_millis?: number
  type: string
  data?: Record<string, unknown>
}

export function parseRouteName(fullname: string): ParsedRouteName | null {
  const idx = fullname.indexOf('|')
  if (idx <= 0 || idx === fullname.length - 1) return null
  const dongleId = fullname.slice(0, idx)
  const routeId = fullname.slice(idx + 1)
  if (!dongleId || !routeId) return null
  return { dongleId, routeId, fullname }
}

export function buildRouteName(dongleId: string, routeId: string): string {
  return `${dongleId}|${routeId}`
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const ss = s.toString().padStart(2, '0')
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${ss}`
  }
  return `${m}:${ss}`
}

export function getRouteDurationSeconds(route: {
  start_time?: number
  end_time?: number
  maxqlog?: number
  maxcamera?: number
  maxlog?: number
}): number {
  if (
    typeof route.start_time === 'number' &&
    typeof route.end_time === 'number' &&
    route.end_time > route.start_time
  ) {
    const startMs = route.start_time > 1e12 ? route.start_time : route.start_time * 1000
    const endMs = route.end_time > 1e12 ? route.end_time : route.end_time * 1000
    return Math.max(0, (endMs - startMs) / 1000)
  }
  const maxSeg = Math.max(route.maxqlog ?? -1, route.maxcamera ?? -1, route.maxlog ?? -1)
  return maxSeg >= 0 ? (maxSeg + 1) * 60 : 0
}

export function getSegmentDataUrl(
  dongleId: string,
  routeId: string,
  segment: number,
  file: 'coords.json' | 'events.json' | 'sprite.jpg',
): string {
  const url = `${apiBaseUrl}/connectdata/${encodeURIComponent(dongleId)}/${encodeURIComponent(routeId)}/${segment}/${file}`
  return isSafeHttpUrl(url, import.meta.env.DEV) ? url : ''
}

export function getRouteHlsUrl(routeName: string): string {
  const url = `${apiBaseUrl}/v1/route/${encodeURIComponent(routeName)}/qcamera.m3u8`
  return isSafeHttpUrl(url, import.meta.env.DEV) ? url : ''
}

export function getRouteDownloadUrl(
  dongleId: string,
  routeId: string,
  fileType: 'qcamera' | 'fcamera' | 'ecamera' | 'dcamera' = 'qcamera',
): string {
  const url = `${apiBaseUrl}/connectdata/download/${encodeURIComponent(dongleId)}/${encodeURIComponent(routeId)}/${fileType}`
  return isSafeHttpUrl(url, import.meta.env.DEV) ? url : ''
}

export function getEventOffsetSeconds(event: RouteEventItem, segmentIndex: number): number {
  if (typeof event.route_offset_millis === 'number') {
    return event.route_offset_millis / 1000
  }
  if (typeof event.offset_millis === 'number') {
    return segmentIndex * 60 + event.offset_millis / 1000
  }
  return segmentIndex * 60
}

export function formatRouteDateTime(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const date =
    typeof value === 'number'
      ? new Date(value > 1e12 ? value : value * 1000)
      : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function getRangeStartMs(range: string): number {
  const now = Date.now()
  if (range === '7d') return now - 7 * 24 * 60 * 60 * 1000
  if (range === '30d') return now - 30 * 24 * 60 * 60 * 1000
  // "all": 5 years back
  return now - 5 * 365 * 24 * 60 * 60 * 1000
}

export function findNearestCoord(
  coords: RouteCoordPoint[],
  targetTimeSec: number,
): RouteCoordPoint | null {
  if (!coords.length) return null
  let low = 0
  let high = coords.length - 1
  while (low < high) {
    const mid = (low + high) >> 1
    if (coords[mid].t < targetTimeSec) low = mid + 1
    else high = mid
  }
  if (low > 0) {
    const prev = coords[low - 1]
    const curr = coords[low]
    return Math.abs(prev.t - targetTimeSec) <= Math.abs(curr.t - targetTimeSec) ? prev : curr
  }
  return coords[low]
}
