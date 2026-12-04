import { studyDay } from '@/lib/srs/day'
import { migrate, ProgressError, type Progress } from './schema'

export function backupFile(p: Progress, now: Date): { filename: string; json: string } {
  return { filename: `portugues-progress-${studyDay(now)}.json`, json: JSON.stringify(p, null, 2) }
}

/** Throws ProgressError with a message fit to show to the learner. Rejects the whole file on any bad card. */
export function parseBackup(text: string): Progress {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ProgressError("This file isn't a progress backup.")
  }
  return migrate(data)
}
