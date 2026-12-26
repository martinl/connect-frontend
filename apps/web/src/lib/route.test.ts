import { describe, expect, it } from 'vitest'
import {
  buildRouteName,
  findNearestCoord,
  formatPlaybackTime,
  getEventOffsetSeconds,
  getRouteDurationSeconds,
  parseRouteName,
} from './route'

describe('route helpers', () => {
  it('parses and builds route names', () => {
    const parsed = parseRouteName('1a2b3c4d5e6f7a8b|2026-12-26--12-00-00')
    expect(parsed).toEqual({
      dongleId: '1a2b3c4d5e6f7a8b',
      routeId: '2026-12-26--12-00-00',
      fullname: '1a2b3c4d5e6f7a8b|2026-12-26--12-00-00',
    })
    expect(buildRouteName('1a2b3c4d5e6f7a8b', '2026-12-26--12-00-00')).toBe(
      '1a2b3c4d5e6f7a8b|2026-12-26--12-00-00',
    )
    expect(parseRouteName('invalid')).toBeNull()
  })

  it('formats playback times', () => {
    expect(formatPlaybackTime(0)).toBe('0:00')
    expect(formatPlaybackTime(65)).toBe('1:05')
    expect(formatPlaybackTime(3661)).toBe('1:01:01')
    expect(formatPlaybackTime(-5)).toBe('0:00')
  })

  it('computes route duration from timestamps or segments', () => {
    expect(getRouteDurationSeconds({ start_time: 1000, end_time: 1180 })).toBe(180)
    expect(getRouteDurationSeconds({ maxcamera: 2 })).toBe(180)
    expect(getRouteDurationSeconds({})).toBe(0)
  })

  it('computes event offsets in seconds', () => {
    expect(getEventOffsetSeconds({ type: 'engage', time: 0, route_offset_millis: 15500 }, 2)).toBe(15.5)
    expect(getEventOffsetSeconds({ type: 'engage', time: 0, offset_millis: 12000 }, 2)).toBe(132)
    expect(getEventOffsetSeconds({ type: 'engage', time: 0 }, 3)).toBe(180)
  })

  it('finds nearest coordinate by timestamp', () => {
    const coords = [
      { t: 0, lat: 1, lng: 1 },
      { t: 10, lat: 2, lng: 2 },
      { t: 20, lat: 3, lng: 3 },
    ]
    expect(findNearestCoord(coords, 12)?.lat).toBe(2)
    expect(findNearestCoord(coords, 18)?.lat).toBe(3)
    expect(findNearestCoord([], 5)).toBeNull()
  })
})
