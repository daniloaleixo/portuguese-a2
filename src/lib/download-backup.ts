import { backupFile } from '@/lib/storage/backup'
import type { Progress } from '@/lib/storage/schema'

type Update = (fn: (p: Progress) => Progress) => void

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
 * Saves a backup file of `progress` and records `lastBackupAt`. Call from a tap handler.
 * Uses the share sheet where files can be shared (reliable in the iPhone home-screen app),
 * else a download link. Resolves false, recording nothing, if she cancels the share sheet.
 */
export async function saveBackup(progress: Progress, update: Update): Promise<boolean> {
  const now = new Date()
  const { filename, json } = backupFile(progress, now)
  const record = () => update((p) => ({ ...p, lastBackupAt: now.toISOString() }))

  const file = typeof File === 'function' ? new File([json], filename, { type: 'application/json' }) : null
  if (file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      record()
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      // Any other failure: fall through to the download link.
    }
  }
  download(filename, json)
  record()
  return true
}
