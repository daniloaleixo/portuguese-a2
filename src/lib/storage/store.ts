import { emptyProgress, migrate, ProgressError, STORAGE_KEY, type Progress } from './schema'

type Store = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Load saved progress. If the stored value is unreadable (corrupt JSON, invalid shape, newer version),
 * its raw text is copied to `ptbr-flashcards.rescued-<ISO time>` and empty progress is returned.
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
    const key = `${STORAGE_KEY}.rescued-${now.toISOString()}`
    try {
      storage.setItem(key, raw)
      return { progress: emptyProgress(now), rescuedKey: key }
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
