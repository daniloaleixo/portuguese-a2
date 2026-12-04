import { describe, expect, it } from 'vitest'
import type { Deck, Word } from '@/lib/deck/types'
import { emptyProgress } from '@/lib/storage/schema'
import { applyRating } from '@/lib/srs/queue'
import { homeStats } from '@/lib/srs/stats'

const w = (pt: string): Word => ({
  pt, en: pt, pos: 'noun', gender: '', sentencePt: '', sentenceEn: '', topic: 't', wordAudio: '', sentenceAudio: '',
})
const deck: Deck = { words: ['a', 'b', 'c', 'd', 'e'].map(w) }
const at = (s: string) => new Date(s)

describe('homeStats', () => {
  it('streak', () => {
    const p = emptyProgress(at('2026-12-01T10:00:00'))
    p.studyDays = ['2026-12-02', '2026-12-03', '2026-12-04']
    expect(homeStats(deck, p, at('2026-12-04T10:00:00')).streak).toBe(3)
    expect(homeStats(deck, p, at('2026-12-05T10:00:00')).streak).toBe(3)
    expect(homeStats(deck, p, at('2026-12-06T10:00:00')).streak).toBe(0)
  })

  it('a rating at 01:30 counts as the previous day for the streak', () => {
    let p = emptyProgress(at('2026-12-01T10:00:00'))
    p.studyDays = ['2026-12-02', '2026-12-03']
    p = applyRating(p, 'a|pt-en', 3, at('2026-12-05T01:30:00'))
    expect(p.studyDays).toEqual(['2026-12-02', '2026-12-03', '2026-12-04'])
    expect(homeStats(deck, p, at('2026-12-05T10:00:00')).streak).toBe(3)
  })

  it('backup reminder', () => {
    const now = at('2026-12-30T10:00:00')
    const p = emptyProgress(at('2026-12-29T10:00:00'))
    p.lastBackupAt = at('2026-12-08T10:00:00').toISOString() // 22 days
    expect(homeStats(deck, p, now).backupReminder).toBe(true)
    p.lastBackupAt = at('2026-12-10T10:00:00').toISOString() // 20 days
    expect(homeStats(deck, p, now).backupReminder).toBe(false)
    p.lastBackupAt = null
    p.createdAt = at('2026-12-08T10:00:00').toISOString()
    expect(homeStats(deck, p, now).backupReminder).toBe(true)
    p.createdAt = at('2026-12-10T10:00:00').toISOString()
    expect(homeStats(deck, p, now).backupReminder).toBe(false)
  })

  it('counts words seen, new left, total', () => {
    const now = at('2026-12-04T10:00:00')
    let p = emptyProgress(now)
    p.settings.newPerDay = 2
    expect(homeStats(deck, p, now)).toMatchObject({ due: 0, newLeft: 2, wordsSeen: 0, totalWords: 5 })
    p = applyRating(p, 'a|pt-en', 1, now)
    const s = homeStats(deck, p, now)
    expect(s.wordsSeen).toBe(1)
    expect(s.newLeft).toBe(1)
    expect(s.due).toBe(1) // learning card due within today
  })
})
