import { describe, expect, it } from 'vitest'
import { daysBetween, nextDayStart, studyDay } from '@/lib/srs/day'

describe('studyDay', () => {
  it('belongs to the previous day before 04:00', () => {
    expect(studyDay(new Date(2026, 11, 5, 1, 30))).toBe('2026-12-04')
  })
  it('starts a new day at 04:00', () => {
    expect(studyDay(new Date(2026, 11, 5, 4, 0))).toBe('2026-12-05')
  })
})

describe('nextDayStart', () => {
  it('is 04:00 tomorrow in the evening', () => {
    expect(nextDayStart(new Date(2026, 11, 4, 23, 0)).getTime()).toBe(new Date(2026, 11, 5, 4, 0).getTime())
  })
  it('is 04:00 today in the small hours', () => {
    expect(nextDayStart(new Date(2026, 11, 5, 2, 0)).getTime()).toBe(new Date(2026, 11, 5, 4, 0).getTime())
  })
  it('is strictly after exactly 04:00', () => {
    expect(nextDayStart(new Date(2026, 11, 5, 4, 0)).getTime()).toBe(new Date(2026, 11, 6, 4, 0).getTime())
  })
})

describe('daysBetween', () => {
  it('counts b minus a', () => {
    expect(daysBetween('2026-12-04', '2026-12-07')).toBe(3)
    expect(daysBetween('2026-12-07', '2026-12-04')).toBe(-3)
    expect(daysBetween('2026-12-04', '2026-12-04')).toBe(0)
  })
  it('is DST-safe', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
  })
  it('crosses year ends', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
  })
})
