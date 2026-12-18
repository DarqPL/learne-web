import { describe, expect, it } from 'vitest'
import {
  formatDurationSeconds,
  formatVietnamDateTime,
  getVietnamMonthRangeIso,
  getVietnamTodayIso,
} from './lessonAttemptAnalyticsUtils'

describe('lessonAttemptAnalyticsUtils', () => {
  it('computes Vietnam dates and month range independently of UTC', () => {
    const instant = new Date('2026-12-18T08:30:00Z')
    expect(getVietnamTodayIso(instant)).toBe('2026-12-18')
    expect(getVietnamMonthRangeIso(instant)).toEqual({ from: '2026-12-01', to: '2026-12-31' })

    // 17:30 UTC on Dec 17 is already Dec 18 in Asia/Ho_Chi_Minh.
    expect(getVietnamTodayIso(new Date('2026-12-17T17:30:00Z'))).toBe('2026-12-18')
    expect(getVietnamMonthRangeIso(new Date('2026-02-15T00:00:00Z'))).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    })
  })

  it('formats timestamps in Vietnam time as HH:mm dd/MM/yyyy', () => {
    expect(formatVietnamDateTime('2026-12-18T08:30:00Z')).toBe('15:30 18/12/2026')
    expect(formatVietnamDateTime('2026-12-17T17:00:00Z')).toBe('00:00 18/12/2026')
  })

  it('formats durations as mm:ss, h:mm:ss, or an em dash for null', () => {
    expect(formatDurationSeconds(null)).toBe('—')
    expect(formatDurationSeconds(135)).toBe('02:15')
    expect(formatDurationSeconds(3661)).toBe('1:01:01')
    expect(formatDurationSeconds(0)).toBe('00:00')
    expect(formatDurationSeconds(7200)).toBe('2:00:00')
  })
})
