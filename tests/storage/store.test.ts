import { describe, expect, it } from 'vitest'
import { emptyProgress, ProgressError, STORAGE_KEY } from '@/lib/storage/schema'
import { listRescued, loadProgress, saveProgress } from '@/lib/storage/store'
import { fakeStorage } from './fakeStorage'

const now = new Date('2026-12-04T10:00:00Z')
const rescuedKey = `${STORAGE_KEY}.rescued-2026-12-04T10:00:00.000Z`

describe('loadProgress', () => {
  it('returns empty progress and writes nothing on empty storage', () => {
    const s = fakeStorage()
    const r = loadProgress(s, now)
    expect(r).toEqual({ progress: emptyProgress(now), rescuedKey: null })
    expect(s.map.size).toBe(0)
  })
  it('round-trips save and load', () => {
    const s = fakeStorage()
    const p = emptyProgress(now)
    p.studyDays = ['2026-12-04']
    p.lastBackupAt = '2026-12-04T10:00:00.000Z'
    saveProgress(s, p)
    expect(loadProgress(s, new Date('2027-01-01T00:00:00Z'))).toEqual({ progress: p, rescuedKey: null })
  })
  it('rescues corrupt JSON and keeps the original untouched', () => {
    const s = fakeStorage({ [STORAGE_KEY]: '{oops' })
    const r = loadProgress(s, now)
    expect(r.rescuedKey).toBe(rescuedKey)
    expect(r.progress).toEqual(emptyProgress(now))
    expect(s.map.get(rescuedKey)).toBe('{oops')
    expect(s.map.get(STORAGE_KEY)).toBe('{oops')
  })
  it('rescues a future schemaVersion', () => {
    const raw = JSON.stringify({ schemaVersion: 99 })
    const s = fakeStorage({ [STORAGE_KEY]: raw })
    const r = loadProgress(s, now)
    expect(r.rescuedKey).toBe(rescuedKey)
    expect(r.progress).toEqual(emptyProgress(now))
    expect(s.map.get(rescuedKey)).toBe(raw)
    expect(s.map.get(STORAGE_KEY)).toBe(raw)
  })
  it('rescues a structurally invalid card', () => {
    const p = emptyProgress(now)
    const raw = JSON.stringify({ ...p, cards: { 'a|pt-en': { state: 9 } } })
    const s = fakeStorage({ [STORAGE_KEY]: raw })
    expect(loadProgress(s, now).rescuedKey).toBe(rescuedKey)
  })
  it('uses a different key for each rescue of different data', () => {
    const s = fakeStorage({ [STORAGE_KEY]: '{oops' })
    loadProgress(s, now)
    s.setItem(STORAGE_KEY, '{oops2')
    loadProgress(s, new Date('2026-12-04T10:00:01Z'))
    expect(s.map.size).toBe(3)
  })
  it('reuses an existing rescue copy of the identical raw string and writes nothing', () => {
    const s = fakeStorage({ [STORAGE_KEY]: '{oops' })
    loadProgress(s, now)
    let writes = 0
    const set = s.setItem
    s.setItem = (k: string, v: string) => {
      writes++
      set(k, v)
    }
    const r = loadProgress(s, new Date('2026-12-05T10:00:00Z'))
    expect(r.rescuedKey).toBe(rescuedKey)
    expect(r.progress).toEqual(emptyProgress(new Date('2026-12-05T10:00:00Z')))
    expect(writes).toBe(0)
    expect(s.map.size).toBe(2)
  })
  it('throws ProgressError and leaves the original if the rescue write fails', () => {
    const s = fakeStorage({ [STORAGE_KEY]: '{oops' })
    s.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
    expect(() => loadProgress(s, now)).toThrow(ProgressError)
    expect(() => loadProgress(s, now)).toThrow("couldn't make a safe copy")
    expect(s.map.get(STORAGE_KEY)).toBe('{oops')
    expect(s.map.size).toBe(1)
  })
})

describe('listRescued', () => {
  it('returns every rescue key with its raw string, oldest first, and nothing else', () => {
    const a = `${STORAGE_KEY}.rescued-2026-12-01T10:00:00.000Z`
    const b = `${STORAGE_KEY}.rescued-2026-12-03T10:00:00.000Z`
    const s = fakeStorage({ [b]: 'B', [STORAGE_KEY]: '{}', other: 'x', [a]: 'A', [`${STORAGE_KEY}.rescuedX`]: 'no' })
    expect(listRescued(s)).toEqual([
      { key: a, raw: 'A' },
      { key: b, raw: 'B' },
    ])
  })
  it('returns an empty list when nothing was rescued', () => {
    expect(listRescued(fakeStorage({ [STORAGE_KEY]: '{}' }))).toEqual([])
  })
})

describe('saveProgress', () => {
  it('lets setItem errors propagate', () => {
    const s = fakeStorage()
    s.setItem = () => { throw new Error('quota') }
    expect(() => saveProgress(s, emptyProgress(now))).toThrow('quota')
  })
})
