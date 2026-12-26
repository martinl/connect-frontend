export type UnitSystem = 'metric' | 'imperial'

const MILES_TO_KM = 1.609344
const MPS_TO_KMH = 3.6
const MPS_TO_MPH = 2.23693629
const METERS_TO_FEET = 3.28084

/** Backend DrivingStatistics.distance is in miles. */
export function formatDistanceFromMiles(miles: number, units: UnitSystem): string {
  if (!Number.isFinite(miles)) return '—'
  if (units === 'metric') {
    const km = miles * MILES_TO_KM
    return `${km.toFixed(km >= 100 ? 0 : 1)} km`
  }
  return `${miles.toFixed(miles >= 100 ? 0 : 1)} mi`
}

/** Backend GPS speed is in m/s. */
export function formatSpeedFromMps(mps: number, units: UnitSystem): string {
  if (!Number.isFinite(mps)) return '—'
  if (units === 'metric') {
    return `${Math.round(mps * MPS_TO_KMH)} km/h`
  }
  return `${Math.round(mps * MPS_TO_MPH)} mph`
}

/** Backend GPS accuracy is in meters. */
export function formatAccuracyFromMeters(meters: number, units: UnitSystem): string {
  if (!Number.isFinite(meters)) return '—'
  if (units === 'metric') {
    return `±${Math.round(meters)} m`
  }
  return `±${Math.round(meters * METERS_TO_FEET)} ft`
}

export function formatDurationMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '—'
  const total = Math.round(minutes)
  if (total < 60) return `${total}m`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/** Device considered online if last_athena_ping (unix seconds) is within 5 minutes. */
export function isDeviceOnline(lastAthenaPingSec: number | null | undefined, nowMs = Date.now()): boolean {
  if (!lastAthenaPingSec || !Number.isFinite(lastAthenaPingSec)) return false
  const pingMs = lastAthenaPingSec > 1e12 ? lastAthenaPingSec : lastAthenaPingSec * 1000
  return nowMs - pingMs < 5 * 60 * 1000
}

export function formatRelativeTime(unixTimestamp: number | null | undefined, nowMs = Date.now()): string {
  if (!unixTimestamp || !Number.isFinite(unixTimestamp)) return 'Never'
  const tsMs = unixTimestamp > 1e12 ? unixTimestamp : unixTimestamp * 1000
  const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000))
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  return `${diffDays}d ago`
}

export function formatShortDate(unixSeconds: number | null | undefined): string {
  if (!unixSeconds || !Number.isFinite(unixSeconds)) return '—'
  const date = new Date(unixSeconds > 1e12 ? unixSeconds : unixSeconds * 1000)
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}
