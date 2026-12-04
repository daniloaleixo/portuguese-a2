import { describe, expect, it } from 'vitest'
import { studyDay } from '@/lib/srs/day'
import { previewLabels, rate } from '@/lib/srs/scheduler'

const now = new Date(2026, 11, 4, 10, 0)

describe('rate', () => {
  it('creates a card from undefined', () => {
    const c = rate(undefined, 3, now)
    expect(c.reps).toBe(1)
    expect(c.introducedOn).toBe(studyDay(now))
    expect(new Date(c.due).getTime()).toBeGreaterThan(now.getTime())
  })
  it('introducedOn uses the study day (01:30 is the previous day)', () => {
    expect(rate(undefined, 3, new Date(2026, 11, 5, 1, 30)).introducedOn).toBe('2026-12-04')
  })
  it('keeps introducedOn on later ratings', () => {
    const c = rate(undefined, 3, now)
    const later = new Date(2026, 11, 9, 10, 0)
    const c2 = rate(c, 3, later)
    expect(c2.introducedOn).toBe(c.introducedOn)
    expect(c2.reps).toBe(2)
    expect(c2.last_review).toBe(later.toISOString())
  })
  it('round-trips through JSON', () => {
    const c = rate(undefined, 3, now)
    const later = new Date(2026, 11, 5, 10, 0)
    expect(() => rate(JSON.parse(JSON.stringify(c)), 3, later)).not.toThrow()
  })
  it('stores dates as ISO strings', () => {
    const c = rate(undefined, 1, now)
    expect(typeof c.due).toBe('string')
    expect(Number.isNaN(Date.parse(c.due))).toBe(false)
  })
})

describe('previewLabels', () => {
  it('labels a new card', () => {
    const l = previewLabels(undefined, now)
    expect(l[1]).toBe('1 min')
    for (const g of [1, 2, 3, 4] as const) expect(l[g]).toMatch(/^\d+ (min|h|days?|mo)$/)
  })
  it('uses days and months for mature cards', () => {
    let c = rate(undefined, 4, now)
    let t = now
    for (let i = 0; i < 6; i++) {
      t = new Date(c.due)
      c = rate(c, 4, t)
    }
    const l = previewLabels(c, new Date(c.last_review!))
    expect(l[4]).toMatch(/^\d+ mo$/)
  })
})
