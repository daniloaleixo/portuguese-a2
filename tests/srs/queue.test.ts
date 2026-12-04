import { describe, expect, it } from 'vitest'
import type { Deck, Word } from '@/lib/deck/types'
import { cardId } from '@/lib/deck/types'
import { emptyProgress, type Progress } from '@/lib/storage/schema'
import { applyRating, dueToday, nextAvailableAt, nextCard, remaining } from '@/lib/srs/queue'

const w = (pt: string): Word => ({
  pt, en: pt + '-en', pos: 'noun', gender: '', sentencePt: '', sentenceEn: '', topic: 't', wordAudio: '', sentenceAudio: '',
})
const deck: Deck = { words: ['a', 'b', 'c', 'd', 'e'].map(w) }
const at = (s: string) => new Date(s) // local time strings without Z
const D1 = at('2026-12-04T10:00:00')
const D2 = at('2026-12-05T10:00:00')

function fresh(newPerDay = 15): Progress {
  const p = emptyProgress(D1)
  p.settings.newPerDay = newPerDay
  return p
}
const idOf = (c: ReturnType<typeof nextCard>) => c?.id

describe('new cards and direction order', () => {
  it('starts with the first word pt-en', () => {
    expect(idOf(nextCard(deck, fresh(), D1))).toBe('a|pt-en')
  })

  it('never offers en-pt on the day pt-en was introduced', () => {
    const p = applyRating(fresh(15), 'a|pt-en', 4, D1)
    expect(idOf(nextCard(deck, p, D1))).toBe('b|pt-en')
    let q = p
    for (const id of ['b|pt-en', 'c|pt-en', 'd|pt-en', 'e|pt-en'] as const) q = applyRating(q, id, 4, D1)
    // plenty of limit left, but a|en-pt must not be offered on the introduction day
    expect(nextCard(deck, q, D1)).toBeNull()
  })

  it('offers en-pt next day before later words pt-en, counting toward the limit', () => {
    let p = fresh(2)
    p = applyRating(p, 'a|pt-en', 4, D1)
    p = applyRating(p, 'b|pt-en', 4, D1)
    expect(nextCard(deck, p, D1)).toBeNull()
    const first = nextCard(deck, p, D2)
    expect(first?.id).toBe('a|en-pt')
    p = applyRating(p, 'a|en-pt', 4, D2)
    expect(idOf(nextCard(deck, p, D2))).toBe('b|en-pt')
    p = applyRating(p, 'b|en-pt', 4, D2)
    expect(nextCard(deck, p, D2)).toBeNull()
  })

  it('limit resets next study day; 01:30 counts toward previous day', () => {
    let p = fresh(2)
    p = applyRating(p, 'a|pt-en', 4, at('2026-12-04T23:00:00'))
    p = applyRating(p, 'b|pt-en', 4, at('2026-12-05T01:30:00'))
    expect(nextCard(deck, p, at('2026-12-05T03:00:00'))).toBeNull()
    expect(nextCard(deck, p, at('2026-12-05T05:00:00'))).not.toBeNull()
  })
})

describe('priority', () => {
  it('learning due now beats review due today beats new', () => {
    let p = fresh()
    p = applyRating(p, 'a|pt-en', 1, D1) // learning, due +1 min
    p.cards['b|pt-en'] = { ...p.cards['a|pt-en'], state: 2, due: at('2026-12-04T18:00:00').toISOString(), last_review: at('2026-12-03T10:00:00').toISOString(), introducedOn: '2026-12-03' }
    p.cards['c|pt-en'] = { ...p.cards['b|pt-en'], due: at('2026-12-04T09:00:00').toISOString() }
    const now = at('2026-12-04T10:02:00')
    expect(idOf(nextCard(deck, p, now))).toBe('a|pt-en')
    p = applyRating(p, 'a|pt-en', 4, now)
    // reviews by due ascending
    expect(idOf(nextCard(deck, p, now))).toBe('c|pt-en')
  })

  it('shows learning early within 20 minutes when nothing else remains, else null', () => {
    let p = fresh(1)
    p = applyRating(p, 'a|pt-en', 1, D1)
    expect(idOf(nextCard(deck, p, D1))).toBe('a|pt-en')
    const q = fresh(1)
    q.cards['a|pt-en'] = { ...p.cards['a|pt-en'], due: at('2026-12-04T10:30:00').toISOString() }
    expect(nextCard(deck, q, D1)).toBeNull()
  })

  it('Again re-queues the same card after a minute', () => {
    let p = fresh(15)
    p = applyRating(p, 'a|pt-en', 1, D1)
    expect(idOf(nextCard(deck, p, D1))).toBe('b|pt-en')
    const later = new Date(D1.getTime() + 61_000)
    expect(idOf(nextCard(deck, p, later))).toBe('a|pt-en')
  })

  it('learning card due now is not hidden by new cards or reviews', () => {
    const p = fresh()
    p.cards['b|pt-en'] = {
      due: D1.toISOString(), stability: 1, difficulty: 5, scheduled_days: 0, learning_steps: 0, reps: 1, lapses: 0,
      state: 1, last_review: at('2026-12-04T09:50:00').toISOString(), introducedOn: '2026-12-04',
    }
    expect(idOf(nextCard(deck, p, D1))).toBe('b|pt-en')
  })
})

describe('sibling rule', () => {
  it('holds back the other direction of a card rated today, both ways', () => {
    let p = fresh()
    p = applyRating(p, 'a|pt-en', 4, D1)
    // make a|en-pt a due review today
    p.cards['a|en-pt'] = { ...p.cards['a|pt-en'], state: 2, due: at('2026-12-04T08:00:00').toISOString(), last_review: at('2026-12-02T10:00:00').toISOString(), introducedOn: '2026-12-02' }
    const now = at('2026-12-04T11:00:00')
    expect(idOf(nextCard(deck, p, now))).toBe('b|pt-en')
    // opposite: rate en-pt today, pt-en due review is held back
    let q = fresh()
    q.cards['a|pt-en'] = { ...p.cards['a|en-pt'] }
    q.cards['a|en-pt'] = { ...p.cards['a|en-pt'] }
    q = applyRating(q, 'a|en-pt', 3, D1)
    expect(idOf(nextCard(deck, q, now))).toBe('b|pt-en')
  })

  it('does not block the card itself', () => {
    let p = fresh(15)
    p = applyRating(p, 'a|pt-en', 1, D1)
    expect(idOf(nextCard(deck, p, D1))).toBe('b|pt-en')
    expect(idOf(nextCard(deck, p, new Date(D1.getTime() + 61_000)))).toBe('a|pt-en')
  })

  it('holds back a learning card whose sibling was reviewed on the same study day', () => {
    // a|pt-en rated at 03:55 (study day 12-04) -> learning, due 04:05 on study day 12-05
    let p = applyRating(fresh(15), 'a|pt-en', 1, at('2026-12-05T03:55:00'))
    p.cards['a|pt-en'] = { ...p.cards['a|pt-en'], due: at('2026-12-05T04:05:00').toISOString() }
    expect(idOf(nextCard(deck, p, at('2026-12-05T04:01:00')))).toBe('a|en-pt')
    p = applyRating(p, 'a|en-pt', 3, at('2026-12-05T04:01:00'))
    // pt-en is now learning-due but its sibling was reviewed today: held back
    expect(idOf(nextCard(deck, p, at('2026-12-05T04:06:00')))).toBe('b|pt-en')
  })
})

describe('applyRating', () => {
  it('is pure and records the study day sorted and unique', () => {
    const p = fresh()
    p.studyDays = ['2026-12-01']
    const snapshot = JSON.stringify(p)
    const out = applyRating(p, 'a|pt-en', 3, D1)
    expect(JSON.stringify(p)).toBe(snapshot)
    expect(out).not.toBe(p)
    expect(out.studyDays).toEqual(['2026-12-01', '2026-12-04'])
    expect(applyRating(out, 'b|pt-en', 3, D1).studyDays).toEqual(['2026-12-01', '2026-12-04'])
    expect(out.cards[cardId(w('a'), 'pt-en')].introducedOn).toBe('2026-12-04')
  })
})

describe('remaining', () => {
  it('counts new left, due reviews and learning due today', () => {
    let p = fresh(3)
    expect(remaining(deck, p, D1)).toBe(3)
    p = applyRating(p, 'a|pt-en', 1, D1) // learning due in 1 min, today
    expect(remaining(deck, p, D1)).toBe(1 + 2) // learning + 2 new left
    p = applyRating(p, 'b|pt-en', 4, D1)
    expect(remaining(deck, p, D1)).toBe(1 + 1)
  })
})

describe('dueToday / remaining with both directions due', () => {
  const review = (due: string, last: string) => ({
    due: at(due).toISOString(), stability: 5, difficulty: 5, scheduled_days: 3, learning_steps: 0, reps: 2, lapses: 0,
    state: 2 as const, last_review: at(last).toISOString(), introducedOn: '2026-11-20',
  })

  it('counts a word once when both directions are due', () => {
    const p = fresh(0)
    p.cards['b|pt-en'] = review('2026-12-04T08:00:00', '2026-12-01T10:00:00')
    p.cards['b|en-pt'] = review('2026-12-04T09:00:00', '2026-12-01T10:00:00')
    const now = at('2026-12-04T10:00:00')
    expect(dueToday(deck, p, now)).toBe(1)
    expect(remaining(deck, p, now)).toBe(1)
    expect(idOf(nextCard(deck, p, now))).toBe('b|pt-en')
  })

  it('counts only the card reviewed today (if still learning) when its sibling is held back', () => {
    let p = fresh(0)
    p.cards['b|en-pt'] = review('2026-12-04T08:00:00', '2026-12-01T10:00:00')
    p.cards['b|pt-en'] = review('2026-12-04T08:00:00', '2026-12-01T10:00:00')
    p = applyRating(p, 'b|pt-en', 1, D1)
    expect(dueToday(deck, p, D1)).toBe(1)
    expect(idOf(nextCard(deck, p, new Date(D1.getTime() + 61_000)))).toBe('b|pt-en')
    p = applyRating(p, 'b|pt-en', 4, new Date(D1.getTime() + 61_000))
    expect(dueToday(deck, p, new Date(D1.getTime() + 120_000))).toBe(0)
  })
})

describe('01:30 belongs to the previous study day', () => {
  it('sibling rule uses the study day', () => {
    const p = applyRating(fresh(15), 'a|pt-en', 4, at('2026-12-05T01:30:00'))
    expect(p.studyDays).toEqual(['2026-12-04'])
    p.cards['a|en-pt'] = { ...p.cards['a|pt-en'], state: 2, due: at('2026-12-04T08:00:00').toISOString(), introducedOn: '2026-12-03' }
    // 03:00 is still study day 12-04: a|en-pt blocked
    expect(idOf(nextCard(deck, p, at('2026-12-05T03:00:00')))).toBe('b|pt-en')
    // 05:00 is study day 12-05: no longer blocked, due review served
    expect(idOf(nextCard(deck, p, at('2026-12-05T05:00:00')))).toBe('a|en-pt')
  })
})

describe('nextAvailableAt', () => {
  const learningCard = (due: string, lastReview: string, introducedOn: string) => ({
    due: at(due).toISOString(), stability: 1, difficulty: 5, scheduled_days: 0, learning_steps: 0, reps: 1, lapses: 0,
    state: 1 as const, last_review: at(lastReview).toISOString(), introducedOn,
  })

  it('is now when nextCard has a card', () => {
    expect(nextAvailableAt(deck, fresh(), D1)).toEqual(D1)
  })

  it('is when the earliest learning card enters the early window, matching nextCard', () => {
    const p = fresh(0)
    p.cards['a|pt-en'] = learningCard('2026-12-04T11:00:00', '2026-12-04T09:50:00', '2026-12-04')
    p.cards['b|pt-en'] = learningCard('2026-12-04T12:00:00', '2026-12-04T09:50:00', '2026-12-04')
    expect(nextCard(deck, p, D1)).toBeNull()
    const t = nextAvailableAt(deck, p, D1)!
    expect(t).toEqual(at('2026-12-04T10:40:00'))
    expect(nextCard(deck, p, new Date(t.getTime() - 1000))).toBeNull()
    expect(idOf(nextCard(deck, p, t))).toBe('a|pt-en')
  })

  it('at 03:40 a learning card due 04:05 is still offered at 03:45 (before the new day)', () => {
    const p = fresh(0)
    p.cards['a|pt-en'] = learningCard('2026-12-05T04:05:00', '2026-12-05T03:30:00', '2026-12-04')
    const now = at('2026-12-05T03:40:00')
    expect(nextCard(deck, p, now)).toBeNull()
    const t = nextAvailableAt(deck, p, now)!
    expect(t).toEqual(at('2026-12-05T03:45:00'))
    expect(idOf(nextCard(deck, p, t))).toBe('a|pt-en')
  })

  it('is null when the next learning card only comes after the next day start', () => {
    const p = fresh(0)
    p.cards['a|pt-en'] = learningCard('2026-12-05T09:00:00', '2026-12-04T09:50:00', '2026-12-04')
    expect(nextAvailableAt(deck, p, D1)).toBeNull()
  })

  it('ignores learning cards held back by the sibling rule', () => {
    const p = fresh(0)
    p.cards['a|en-pt'] = learningCard('2026-12-04T11:00:00', '2026-12-04T09:00:00', '2026-12-03')
    p.cards['a|pt-en'] = { ...learningCard('2026-12-20T10:00:00', '2026-12-04T09:30:00', '2026-12-03'), state: 2 }
    expect(nextAvailableAt(deck, p, D1)).toBeNull()
  })

  it('is null with nothing left', () => {
    expect(nextAvailableAt(deck, fresh(0), D1)).toBeNull()
  })
})
