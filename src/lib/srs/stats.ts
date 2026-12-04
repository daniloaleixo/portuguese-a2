import type { Deck } from '@/lib/deck/types'
import { cardId } from '@/lib/deck/types'
import { daysBetween, nextDayStart, studyDay } from '@/lib/srs/day'
import { newCardsToOffer } from '@/lib/srs/queue'
import type { Progress } from '@/lib/storage/schema'

export interface HomeStats {
  due: number
  newLeft: number
  streak: number
  wordsSeen: number
  totalWords: number
  backupReminder: boolean
}

const BACKUP_REMINDER_DAYS = 21

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d - 1))
  return t.toISOString().slice(0, 10)
}

function streak(studyDays: string[], today: string): number {
  const days = new Set(studyDays)
  let day = days.has(today) ? today : previousDay(today)
  let n = 0
  while (days.has(day)) {
    n++
    day = previousDay(day)
  }
  return n
}

export function homeStats(deck: Deck, p: Progress, now: Date): HomeStats {
  const today = studyDay(now)
  const endOfDay = nextDayStart(now).getTime()
  let due = 0
  let wordsSeen = 0
  for (const word of deck.words) {
    const pt = p.cards[cardId(word, 'pt-en')]
    const en = p.cards[cardId(word, 'en-pt')]
    if (pt || en) wordsSeen++
    for (const [card, sib] of [[pt, en], [en, pt]] as const) {
      if (!card || card.state === 0 || new Date(card.due).getTime() >= endOfDay) continue
      const learning = card.state === 1 || card.state === 3
      const blocked = !!sib?.last_review && studyDay(new Date(sib.last_review)) === today
      if (learning || !blocked) due++
    }
  }
  const lastBackupDay = studyDay(new Date(p.lastBackupAt ?? p.createdAt))
  return {
    due,
    newLeft: newCardsToOffer(deck, p, now).length,
    streak: streak(p.studyDays, today),
    wordsSeen,
    totalWords: deck.words.length,
    backupReminder: daysBetween(lastBackupDay, today) > BACKUP_REMINDER_DAYS,
  }
}
