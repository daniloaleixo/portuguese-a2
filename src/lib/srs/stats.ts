import type { Deck } from '@/lib/deck/types'
import { cardId } from '@/lib/deck/types'
import { daysBetween, previousDay, studyDay } from '@/lib/srs/day'
import { dueToday, newCardsToOffer } from '@/lib/srs/queue'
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
  const wordsSeen = deck.words.filter((w) => p.cards[cardId(w, 'pt-en')] || p.cards[cardId(w, 'en-pt')]).length
  const lastBackupDay = studyDay(new Date(p.lastBackupAt ?? p.createdAt))
  return {
    due: dueToday(deck, p, now),
    newLeft: newCardsToOffer(deck, p, now).length,
    streak: streak(p.studyDays, today),
    wordsSeen,
    totalWords: deck.words.length,
    backupReminder: daysBetween(lastBackupDay, today) > BACKUP_REMINDER_DAYS,
  }
}
