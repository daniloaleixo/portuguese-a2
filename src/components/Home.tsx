'use client'

import { useState } from 'react'
import type { Deck } from '@/lib/deck/types'
import { SAVE_FAILED_MESSAGE, saveBackup } from '@/lib/download-backup'
import { useInstallPrompt } from '@/lib/install-prompt'
import { homeStats } from '@/lib/srs/stats'
import type { Progress } from '@/lib/storage/schema'
import { useNow } from './useNow'

type Props = {
  deck: Deck
  progress: Progress
  update(fn: (p: Progress) => Progress): void
  /** True while any rescue copy exists on this device. */
  rescued: boolean
  onStudy(): void
  onSettings(): void
}

const fmt = (n: number) => n.toLocaleString('en-US')

export function Home({ deck, progress, update, rescued, onStudy, onSettings }: Props) {
  const now = useNow(60_000)
  const { canInstall, install } = useInstallPrompt()
  const s = homeStats(deck, progress, now)
  const nothingToDo = s.due + s.newLeft === 0
  const [backupFailed, setBackupFailed] = useState(false)

  async function onBackup() {
    setBackupFailed(false)
    if ((await saveBackup(progress, update)) === 'failed') setBackupFailed(true)
  }

  return (
    <main className="screen home">
      <header className="topbar">
        <span className="brand">Português</span>
        <button type="button" className="icon-btn" onClick={onSettings} aria-label="Settings">
          ⚙︎
        </button>
      </header>

      {rescued && (
        <div className="banner banner-warn" role="alert">
          We couldn&apos;t read some saved progress. A copy was kept on this device. Go to Settings → Save rescued data
          and send the file to Danilo.
        </div>
      )}
      {s.backupReminder && (
        <div className="banner banner-info">
          <span>It&apos;s been a while since your last backup.</span>
          <button type="button" className="btn btn-small" onClick={() => void onBackup()}>
            Back up now
          </button>
        </div>
      )}
      {backupFailed && (
        <div className="banner banner-error" role="alert">
          {SAVE_FAILED_MESSAGE}
        </div>
      )}

      <div className="home-body">
        <h1>Oi! 👋</h1>
        <div className="stats">
          <div className="stat">
            <b>{fmt(s.due)}</b>
            <span>to review</span>
          </div>
          <div className="stat">
            <b>{fmt(s.newLeft)}</b>
            <span>new today</span>
          </div>
          <div className="stat">
            <b>
              {s.streak}
              {s.streak > 0 && '🔥'}
            </b>
            <span>day streak</span>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-wide" onClick={onStudy} disabled={nothingToDo}>
          Start studying
        </button>
        {nothingToDo && <p className="muted">All done for today. Até amanhã!</p>}

        <p className="muted small">
          {fmt(s.wordsSeen)} of {fmt(s.totalWords)} words seen
        </p>

        {canInstall && (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => void install()}>
            Install app
          </button>
        )}
      </div>
    </main>
  )
}
