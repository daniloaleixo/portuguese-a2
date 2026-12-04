import { backupFile, rescuedFile } from '@/lib/storage/backup'
import type { Progress } from '@/lib/storage/schema'
import type { Rescued } from '@/lib/storage/store'

type Update = (fn: (p: Progress) => Progress) => void

/** 'cancelled': she closed the share sheet. 'failed': the share sheet failed; nothing was saved. */
export type SaveResult = 'saved' | 'cancelled' | 'failed'

export const SAVE_FAILED_MESSAGE = "Couldn't save the backup. Try again."

function download(filename: string, json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke later: some browsers read the URL after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * Saves a JSON file. Call from a tap handler. Uses the share sheet where files can be shared
 * (reliable in the iPhone home-screen app), else a download link. A failed share does not fall back
 * to a download: after the await the tap no longer counts, so the download may silently not happen.
 */
async function saveJsonFile(filename: string, json: string): Promise<SaveResult> {
  const file = typeof File === 'function' ? new File([json], filename, { type: 'application/json' }) : null
  if (file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'saved'
    } catch (e) {
      return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'failed'
    }
  }
  download(filename, json)
  return 'saved'
}

/** Saves a backup file of `progress` and records `lastBackupAt` only when it was saved. */
export async function saveBackup(progress: Progress, update: Update): Promise<SaveResult> {
  const now = new Date()
  const { filename, json } = backupFile(progress, now)
  const result = await saveJsonFile(filename, json)
  if (result === 'saved') update((p) => ({ ...p, lastBackupAt: now.toISOString() }))
  return result
}

/** Saves every rescue copy in one file. Never deletes the rescue keys. */
export async function saveRescued(rescued: Rescued[]): Promise<SaveResult> {
  const { filename, json } = rescuedFile(rescued, new Date())
  return saveJsonFile(filename, json)
}
