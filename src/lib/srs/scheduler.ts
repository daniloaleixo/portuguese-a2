import { createEmptyCard, fsrs, generatorParameters, type Card, type State } from 'ts-fsrs'
import { studyDay } from './day'

export type Grade = 1 | 2 | 3 | 4

/** ts-fsrs 6.0.1 `Card` with dates as ISO strings, plus the study day of the first rating. */
export type StoredCard = {
  due: string
  stability: number
  difficulty: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: 0 | 1 | 2 | 3
  last_review?: string
  introducedOn: string
}

const f = fsrs(generatorParameters())
const GRADES: Grade[] = [1, 2, 3, 4]

function toCard(c: StoredCard): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as State,
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  }
}

function toStored(c: Card, introducedOn: string): StoredCard {
  const s: StoredCard = {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as 0 | 1 | 2 | 3,
    introducedOn,
  }
  if (c.last_review) s.last_review = c.last_review.toISOString()
  return s
}

export function rate(card: StoredCard | undefined, grade: Grade, now: Date): StoredCard {
  const base = card ? toCard(card) : createEmptyCard(now)
  const { card: next } = f.next(base, now, grade)
  return toStored(next, card?.introducedOn ?? studyDay(now))
}

function label(due: Date, now: Date): string {
  const minutes = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60_000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.round(minutes / 1440)
  if (days < 30) return days === 1 ? '1 day' : `${days} days`
  return `${Math.max(1, Math.round(days / 30))} mo`
}

export function previewLabels(card: StoredCard | undefined, now: Date): Record<Grade, string> {
  const preview = f.repeat(card ? toCard(card) : createEmptyCard(now), now)
  const out = {} as Record<Grade, string>
  for (const g of GRADES) out[g] = label(preview[g].card.due, now)
  return out
}
