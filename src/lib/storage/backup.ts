import { migrate, ProgressError, type Progress } from './schema'
import type { Rescued } from './store'

const pad = (n: number) => String(n).padStart(2, '0')
/** Local calendar date (not the 04:00 study day). */
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function backupFile(p: Progress, now: Date): { filename: string; json: string } {
  return { filename: `portugues-progress-${localDate(now)}.json`, json: JSON.stringify(p, null, 2) }
}

/** All rescue copies, raw strings untouched, for Danilo to recover by hand. */
export function rescuedFile(rescued: Rescued[], now: Date): { filename: string; json: string } {
  return { filename: `portugues-rescued-${localDate(now)}.json`, json: JSON.stringify({ rescued }, null, 2) }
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
