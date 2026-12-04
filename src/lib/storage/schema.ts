import type { CardId } from '@/lib/deck/types'
import type { StoredCard } from '@/lib/srs/scheduler'

export const STORAGE_KEY = 'ptbr-flashcards'
export const CURRENT_VERSION = 1

export interface Progress {
  schemaVersion: 1
  createdAt: string
  cards: Record<CardId, StoredCard>
  studyDays: string[] // sorted, unique, YYYY-MM-DD
  settings: { newPerDay: number; autoplay: boolean }
  lastBackupAt: string | null
}

/** Error whose message is safe to show to the learner. */
export class ProgressError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProgressError'
  }
}

export function emptyProgress(now: Date): Progress {
  return {
    schemaVersion: 1,
    createdAt: now.toISOString(),
    cards: {},
    studyDays: [],
    settings: { newPerDay: 15, autoplay: true },
    lastBackupAt: null,
  }
}

/**
 * migrations[v] upgrades a version-v object to version v+1. Add an entry here
 * (and bump CURRENT_VERSION) whenever the stored shape changes. Exported so tests can extend it.
 */
export const migrations: Record<number, (raw: unknown) => unknown> = {}

const NOT_A_BACKUP = "This file isn't a progress backup."
const damaged = (what: string) => new ProgressError(`This progress data is damaged (${what}).`)

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

function validateCard(id: string, c: unknown): StoredCard {
  const where = `card "${id}"`
  if (!isObject(c)) throw damaged(where)
  if (!isIso(c.due)) throw damaged(`${where}: due`)
  for (const k of ['stability', 'difficulty', 'scheduled_days', 'learning_steps', 'reps', 'lapses'] as const) {
    if (!isNum(c[k])) throw damaged(`${where}: ${k}`)
  }
  if (c.state !== 0 && c.state !== 1 && c.state !== 2 && c.state !== 3) throw damaged(`${where}: state`)
  if (c.last_review !== undefined && !isIso(c.last_review)) throw damaged(`${where}: last_review`)
  if (!isDay(c.introducedOn)) throw damaged(`${where}: introducedOn`)
  const out: StoredCard = {
    due: c.due,
    stability: c.stability as number,
    difficulty: c.difficulty as number,
    scheduled_days: c.scheduled_days as number,
    learning_steps: c.learning_steps as number,
    reps: c.reps as number,
    lapses: c.lapses as number,
    state: c.state,
    introducedOn: c.introducedOn,
  }
  if (c.last_review !== undefined) out.last_review = c.last_review as string
  return out
}

function validateV1(raw: Record<string, unknown>): Progress {
  if (!isIso(raw.createdAt)) throw damaged('createdAt')
  if (!isObject(raw.cards)) throw damaged('cards')
  const cards: Record<CardId, StoredCard> = {}
  for (const [id, c] of Object.entries(raw.cards)) cards[id] = validateCard(id, c)
  if (!Array.isArray(raw.studyDays) || !raw.studyDays.every(isDay)) throw damaged('studyDays')
  const studyDays = [...new Set(raw.studyDays as string[])].sort()
  const s = raw.settings
  if (!isObject(s) || !Number.isInteger(s.newPerDay) || (s.newPerDay as number) < 0 || typeof s.autoplay !== 'boolean') {
    throw damaged('settings')
  }
  if (raw.lastBackupAt !== null && !isIso(raw.lastBackupAt)) throw damaged('lastBackupAt')
  return {
    schemaVersion: 1,
    createdAt: raw.createdAt,
    cards,
    studyDays,
    settings: { newPerDay: s.newPerDay as number, autoplay: s.autoplay },
    lastBackupAt: raw.lastBackupAt as string | null,
  }
}

/** Upgrade any stored/backup object to the current version, validating every field. Never drops data silently. */
export function migrate(raw: unknown): Progress {
  if (!isObject(raw)) throw new ProgressError(NOT_A_BACKUP)
  let version = raw.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    throw new ProgressError(NOT_A_BACKUP)
  }
  if (version > CURRENT_VERSION) throw new ProgressError('This backup is from a newer version of the app.')
  let cur: unknown = raw
  while (version < CURRENT_VERSION) {
    const step = migrations[version]
    if (!step) throw new ProgressError(`This progress data is too old to open (version ${version}).`)
    cur = step(cur)
    if (!isObject(cur)) throw damaged(`migration from version ${version}`)
    version += 1
    cur = { ...cur, schemaVersion: version }
  }
  return validateV1(cur as Record<string, unknown>)
}
