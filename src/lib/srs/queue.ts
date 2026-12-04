import type { CardId, Deck, Direction, Word } from '@/lib/deck/types'
import { cardId } from '@/lib/deck/types'
import { nextDayStart, studyDay } from '@/lib/srs/day'
import { rate, type Grade, type StoredCard } from '@/lib/srs/scheduler'
import type { Progress } from '@/lib/storage/schema'

export type QueueCard = { word: Word; dir: Direction; id: CardId }

const EARLY_LEARNING_MS = 20 * 60_000

const other = (dir: Direction): Direction => (dir === 'pt-en' ? 'en-pt' : 'pt-en')
const isLearning = (c: StoredCard) => c.state === 1 || c.state === 3
const dueMs = (c: StoredCard) => new Date(c.due).getTime()

/** True when the other direction of the same word was reviewed on today's study day. */
function siblingBlocked(p: Progress, word: Word, dir: Direction, today: string): boolean {
  const sib = p.cards[cardId(word, other(dir))]
  return !!sib?.last_review && studyDay(new Date(sib.last_review)) === today
}

/** Study-card entries (seen cards) joined with their word, in deck order. */
function seenCards(deck: Deck, p: Progress): Array<QueueCard & { card: StoredCard }> {
  const out: Array<QueueCard & { card: StoredCard }> = []
  for (const word of deck.words) {
    for (const dir of ['pt-en', 'en-pt'] as const) {
      const id = cardId(word, dir)
      const card = p.cards[id]
      if (card) out.push({ word, dir, id, card })
    }
  }
  return out
}

const byDue = (a: { card: StoredCard }, b: { card: StoredCard }) => dueMs(a.card) - dueMs(b.card)

/** Learning cards not held back by the sibling rule, earliest due first. */
function learningQueue(p: Progress, seen: Array<QueueCard & { card: StoredCard }>, today: string) {
  return seen.filter((c) => isLearning(c.card) && !siblingBlocked(p, c.word, c.dir, today)).sort(byDue)
}

/** New cards allowed right now, in offer order: eligible en-pt first, then unseen pt-en. */
export function newCardsToOffer(deck: Deck, p: Progress, now: Date): QueueCard[] {
  const today = studyDay(now)
  const introduced = Object.values(p.cards).filter((c) => c.introducedOn === today).length
  const limit = Math.max(0, p.settings.newPerDay - introduced)
  if (limit === 0) return []
  const out: QueueCard[] = []
  for (const word of deck.words) {
    const pe = p.cards[cardId(word, 'pt-en')]
    const id = cardId(word, 'en-pt')
    if (pe && !p.cards[id] && pe.introducedOn < today && !siblingBlocked(p, word, 'en-pt', today)) {
      out.push({ word, dir: 'en-pt', id })
    }
  }
  for (const word of deck.words) {
    const id = cardId(word, 'pt-en')
    if (!p.cards[id] && !siblingBlocked(p, word, 'pt-en', today)) out.push({ word, dir: 'pt-en', id })
  }
  return out.slice(0, limit)
}

export function nextCard(deck: Deck, p: Progress, now: Date): QueueCard | null {
  const today = studyDay(now)
  const endOfDay = nextDayStart(now).getTime()
  const t = now.getTime()
  const seen = seenCards(deck, p)
  const strip = ({ word, dir, id }: QueueCard): QueueCard => ({ word, dir, id })

  const learning = learningQueue(p, seen, today)
  const learningDue = learning.find((c) => dueMs(c.card) <= t)
  if (learningDue) return strip(learningDue)

  const review = seen
    .filter((c) => c.card.state === 2 && dueMs(c.card) < endOfDay && !siblingBlocked(p, c.word, c.dir, today))
    .sort(byDue)[0]
  if (review) return strip(review)

  const fresh = newCardsToOffer(deck, p, now)[0]
  if (fresh) return fresh

  const early = learning[0]
  if (early && dueMs(early.card) - t <= EARLY_LEARNING_MS) return strip(early)
  return null
}

/**
 * When nextCard will next have a card: `now` if it has one already, else the moment the earliest
 * learning card comes within the early window, if that is before the next day start; else null.
 */
export function nextAvailableAt(deck: Deck, p: Progress, now: Date): Date | null {
  if (nextCard(deck, p, now)) return now
  const early = learningQueue(p, seenCards(deck, p), studyDay(now))[0]
  if (!early) return null
  const at = dueMs(early.card) - EARLY_LEARNING_MS
  return at < nextDayStart(now).getTime() ? new Date(at) : null
}

/**
 * Cards still to review today (learning and review cards due before the next day start),
 * counting at most one card per word and none held back by the sibling rule.
 */
export function dueToday(deck: Deck, p: Progress, now: Date): number {
  const today = studyDay(now)
  const endOfDay = nextDayStart(now).getTime()
  let n = 0
  for (const word of deck.words) {
    const due = (['pt-en', 'en-pt'] as const).some((dir) => {
      const card = p.cards[cardId(word, dir)]
      return !!card && card.state !== 0 && dueMs(card) < endOfDay && !siblingBlocked(p, word, dir, today)
    })
    if (due) n++
  }
  return n
}

export function remaining(deck: Deck, p: Progress, now: Date): number {
  return dueToday(deck, p, now) + newCardsToOffer(deck, p, now).length
}

export function applyRating(p: Progress, id: CardId, grade: Grade, now: Date): Progress {
  const today = studyDay(now)
  const studyDays = p.studyDays.includes(today) ? [...p.studyDays] : [...p.studyDays, today].sort()
  return { ...p, cards: { ...p.cards, [id]: rate(p.cards[id], grade, now) }, studyDays }
}
