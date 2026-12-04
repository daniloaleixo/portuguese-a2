import { emptyProgress, migrate, ProgressError, STORAGE_KEY, type Progress } from './schema'

type Keys = Pick<Storage, 'length' | 'key' | 'getItem'>
type Store = Keys & Pick<Storage, 'setItem'>

export type Rescued = { key: string; raw: string }

const RESCUE_PREFIX = `${STORAGE_KEY}.rescued-`

/** Every rescue copy (`ptbr-flashcards.rescued-<ISO time>`) with its raw text, oldest first. */
export function listRescued(storage: Keys): Rescued[] {
  const out: Rescued[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key === null || !key.startsWith(RESCUE_PREFIX)) continue
    const raw = storage.getItem(key)
    if (raw !== null) out.push({ key, raw })
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

/**
 * Keeps a copy of `raw` under a rescue key and returns that key. Reuses an existing copy holding the
 * identical string, writing nothing, so repeated failures don't fill the quota. Throws if the write fails.
 */
export function rescueRaw(storage: Store, raw: string, now: Date): string {
  const same = listRescued(storage).find((r) => r.raw === raw)
  if (same) return same.key
  const key = `${RESCUE_PREFIX}${now.toISOString()}`
  storage.setItem(key, raw)
  return key
}

/**
 * Load saved progress. If the stored value is unreadable (corrupt JSON, invalid shape, newer version),
 * its raw text is copied to a rescue key (see rescueRaw) and empty progress is returned.
 * The original key is never written here. If the rescue copy itself fails (e.g. quota), loadProgress
 * throws a ProgressError (never returns empty progress), so no later save can overwrite her only copy.
 * A throwing `getItem` propagates.
 */
export function loadProgress(storage: Store, now: Date): { progress: Progress; rescuedKey: string | null } {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return { progress: emptyProgress(now), rescuedKey: null }
  try {
    return { progress: migrate(JSON.parse(raw)), rescuedKey: null }
  } catch {
    try {
      return { progress: emptyProgress(now), rescuedKey: rescueRaw(storage, raw, now) }
    } catch {
      throw new ProgressError(
        "We couldn't read your saved progress and couldn't make a safe copy of it. Nothing was changed.",
      )
    }
  }
}

/** Errors from `setItem` (e.g. quota) propagate to the caller. */
export function saveProgress(storage: Pick<Storage, 'setItem'>, p: Progress): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(p))
}
