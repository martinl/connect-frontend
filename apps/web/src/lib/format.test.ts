import { describe, expect, it } from 'vitest'
import {
  formatAccuracyFromMeters,
  formatDistanceFromMiles,
  formatDurationMinutes,
  formatRelativeTime,
  formatSpeedFromMps,
  isDeviceOnline,
} from './format'

describe('format helpers', () => {
  it('formats distance in metric and imperial', () => {
    expect(formatDistanceFromMiles(10, 'imperial')).toBe('10.0 mi')
    expect(formatDistanceFromMiles(10, 'metric')).toBe('16.1 km')
    expect(formatDistanceFromMiles(150, 'imperial')).toBe('150 mi')
  })

  it('formats speed from m/s', () => {
    expect(formatSpeedFromMps(10, 'metric')).toBe('36 km/h')
    expect(formatSpeedFromMps(10, 'imperial')).toBe('22 mph')
  })

  it('formats accuracy from meters', () => {
    expect(formatAccuracyFromMeters(10, 'metric')).toBe('±10 m')
    expect(formatAccuracyFromMeters(10, 'imperial')).toBe('±33 ft')
  })

  it('formats duration minutes', () => {
    expect(formatDurationMinutes(45)).toBe('45m')
    expect(formatDurationMinutes(60)).toBe('1h')
    expect(formatDurationMinutes(125)).toBe('2h 5m')
  })

  it('computes device online status and relative time', () => {
    const nowMs = 1_700_000_000_000
    const nowSec = Math.floor(nowMs / 1000)
    expect(isDeviceOnline(nowSec - 60, nowMs)).toBe(true)
    expect(isDeviceOnline(nowSec - 600, nowMs)).toBe(false)
    expect(formatRelativeTime(nowSec - 30, nowMs)).toBe('Just now')
    expect(formatRelativeTime(nowSec - 180, nowMs)).toBe('3m ago')
    expect(formatRelativeTime(nowSec - 7200, nowMs)).toBe('2h ago')
    expect(formatRelativeTime(null, nowMs)).toBe('Never')
  })
})
