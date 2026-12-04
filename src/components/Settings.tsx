'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { SAVE_FAILED_MESSAGE, saveBackup, saveRescued } from '@/lib/download-backup'
import { parseBackup } from '@/lib/storage/backup'
import { ProgressError, type Progress } from '@/lib/storage/schema'
import type { Rescued } from '@/lib/storage/store'

type Update = (fn: (p: Progress) => Progress) => void

type Props = {
  progress: Progress
  update: Update
  /** Rescue copies on this device; "Save rescued data" shows while there are any. */
  rescued: Rescued[]
  onBack(): void
}

const MIN_NEW = 1
const MAX_NEW = 100

const cardCount = (p: Progress) => Object.keys(p.cards).length

export function Settings({ progress, update, rescued, onBack }: Props) {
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

  async function onBackup() {
    setMessage(null)
    const result = await saveBackup(progress, update)
    if (result === 'saved') setMessage({ kind: 'ok', text: 'Backup saved. Keep the file somewhere safe.' })
    if (result === 'failed') setMessage({ kind: 'error', text: SAVE_FAILED_MESSAGE })
  }

  async function onSaveRescued() {
    setMessage(null)
    const result = await saveRescued(rescued)
    if (result === 'saved') setMessage({ kind: 'ok', text: 'Rescued data saved. Please send the file to Danilo.' })
    if (result === 'failed') setMessage({ kind: 'error', text: SAVE_FAILED_MESSAGE })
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
        <button type="button" className="btn btn-wide" onClick={() => void onBackup()}>
          Back up progress
        </button>
        <button type="button" className="btn btn-wide" onClick={() => fileInput.current?.click()}>
          Restore from backup
        </button>
        {rescued.length > 0 && (
          <button type="button" className="btn btn-wide" onClick={() => void onSaveRescued()}>
            Save rescued data
          </button>
        )}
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
