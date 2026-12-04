'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { backupFile, parseBackup } from '@/lib/storage/backup'
import { ProgressError, type Progress } from '@/lib/storage/schema'

type Update = (fn: (p: Progress) => Progress) => void

type Props = {
  progress: Progress
  update: Update
  onBack(): void
}

const MIN_NEW = 1
const MAX_NEW = 100

/** Downloads a backup file of `progress` and records the time. Call from a tap handler. */
export function downloadBackup(progress: Progress, update: Update): void {
  const now = new Date()
  const { filename, json } = backupFile(progress, now)
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke later: some browsers read the URL after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  update((p) => ({ ...p, lastBackupAt: now.toISOString() }))
}

const cardCount = (p: Progress) => Object.keys(p.cards).length

export function Settings({ progress, update, onBack }: Props) {
  const [newText, setNewText] = useState(String(progress.settings.newPerDay))
  const [pending, setPending] = useState<Progress | null>(null)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const setNewPerDay = (n: number) => update((p) => ({ ...p, settings: { ...p.settings, newPerDay: n } }))

  function onNewChange(e: ChangeEvent<HTMLInputElement>) {
    setNewText(e.target.value)
    const n = Number(e.target.value)
    if (Number.isInteger(n) && n >= MIN_NEW && n <= MAX_NEW) setNewPerDay(n)
  }

  function onNewBlur() {
    const n = Math.round(Number(newText))
    const clamped = Number.isFinite(n) && newText.trim() !== '' ? Math.min(MAX_NEW, Math.max(MIN_NEW, n)) : progress.settings.newPerDay
    setNewText(String(clamped))
    if (clamped !== progress.settings.newPerDay) setNewPerDay(clamped)
  }

  function onBackup() {
    downloadBackup(progress, update)
    setMessage({ kind: 'ok', text: 'Backup downloaded. Keep the file somewhere safe.' })
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow choosing the same file again
    if (!file) return
    setMessage(null)
    try {
      setPending(parseBackup(await file.text()))
    } catch (err) {
      const text = err instanceof ProgressError ? err.message : "Couldn't read this file."
      setMessage({ kind: 'error', text })
    }
  }

  function confirmRestore() {
    if (!pending) return
    const restored = pending
    update(() => restored)
    setNewText(String(restored.settings.newPerDay))
    setPending(null)
    setMessage({ kind: 'ok', text: 'Progress restored.' })
  }

  return (
    <main className="screen settings">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
          ‹
        </button>
        <span className="brand">Settings</span>
        <span className="icon-btn" aria-hidden />
      </header>

      <section className="card-list">
        <label className="row">
          <span>New cards per day</span>
          <input
            type="number"
            inputMode="numeric"
            min={MIN_NEW}
            max={MAX_NEW}
            value={newText}
            onChange={onNewChange}
            onBlur={onNewBlur}
          />
        </label>
        <label className="row">
          <span>Play audio automatically</span>
          <input
            type="checkbox"
            className="switch"
            checked={progress.settings.autoplay}
            onChange={(e) => {
              const autoplay = e.target.checked
              update((p) => ({ ...p, settings: { ...p.settings, autoplay } }))
            }}
          />
        </label>
      </section>

      <section className="card-list">
        <button type="button" className="btn btn-wide" onClick={onBackup}>
          Back up progress
        </button>
        <button type="button" className="btn btn-wide" onClick={() => fileInput.current?.click()}>
          Restore from backup
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onFile} />
        <p className="muted small">
          {progress.lastBackupAt
            ? `Last backup: ${new Date(progress.lastBackupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
            : 'No backup yet.'}
        </p>
        {message && (
          <p className={message.kind === 'error' ? 'msg msg-error' : 'msg'} role={message.kind === 'error' ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
      </section>

      {pending && (
        <div className="overlay">
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="restore-title">
            <p id="restore-title">
              {`Replace your current progress (${cardCount(progress)} cards studied) with this backup (${cardCount(pending)} cards)?`}
            </p>
            <div className="dialog-actions">
              <button type="button" className="btn" onClick={() => setPending(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmRestore}>
                Replace
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
