'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Player } from '@/lib/audio-player'
import { cardId, type Deck, type Direction } from '@/lib/deck/types'
import { nextDayStart, studyDay } from '@/lib/srs/day'
import { applyRating, EARLY_LEARNING_MS, nextCard, remaining, type QueueCard } from '@/lib/srs/queue'
import { previewLabels, type Grade } from '@/lib/srs/scheduler'
import type { Progress } from '@/lib/storage/schema'
import { CardView } from './CardView'

type Props = {
  deck: Deck
  progress: Progress
  update(fn: (p: Progress) => Progress): void
  player: Player
  onExit(): void
}

const GRADES: Array<{ grade: Grade; name: string; cls: string }> = [
  { grade: 1, name: 'Again', cls: 'again' },
  { grade: 2, name: 'Hard', cls: 'hard' },
  { grade: 3, name: 'Good', cls: 'good' },
  { grade: 4, name: 'Easy', cls: 'easy' },
]

const WAIT_CHECK_MS = 15_000
const other = (d: Direction): Direction => (d === 'pt-en' ? 'en-pt' : 'pt-en')

/**
 * When nextCard has nothing now: the time the next learning card due today becomes available
 * (nextCard offers learning cards EARLY_LEARNING_MS ahead), or null if none is left today.
 */
function nextLearningAt(deck: Deck, p: Progress, now: Date): number | null {
  const today = studyDay(now)
  const endOfDay = nextDayStart(now).getTime()
  let best: number | null = null
  for (const word of deck.words) {
    for (const dir of ['pt-en', 'en-pt'] as const) {
      const card = p.cards[cardId(word, dir)]
      if (!card || (card.state !== 1 && card.state !== 3)) continue
      const due = new Date(card.due).getTime()
      if (due >= endOfDay) continue
      const sib = p.cards[cardId(word, other(dir))]
      if (sib?.last_review && studyDay(new Date(sib.last_review)) === today) continue
      if (best === null || due < best) best = due
    }
  }
  return best === null ? null : best - EARLY_LEARNING_MS
}

export function Study({ deck, progress, update, player, onExit }: Props) {
  const [now, setNow] = useState(() => new Date())
  const [current, setCurrent] = useState<QueueCard | null>(() => nextCard(deck, progress, new Date()))
  const [revealed, setRevealed] = useState(false)
  const [done, setDone] = useState(0)
  const [turn, setTurn] = useState(0) // bumps on every new card, even if the same card repeats

  const play = useCallback((file: string) => {
    player.play(file).catch(() => {}) // a failed clip must never break studying
  }, [player])

  // While waiting for a learning card, check again regularly and when the app returns to the foreground.
  useEffect(() => {
    if (current) return
    const check = () => {
      const t = new Date()
      setNow(t)
      const c = nextCard(deck, progress, t)
      if (c) {
        setCurrent(c)
        setRevealed(false)
        setTurn((n) => n + 1)
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    const id = window.setInterval(check, WAIT_CHECK_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [current, deck, progress])

  // Autoplay the word: on a pt-en card when the front appears, on an en-pt card when the back appears.
  const autoplay = progress.settings.autoplay
  const autoFile = current && (current.dir === 'pt-en') !== revealed ? current.word.wordAudio : null
  useEffect(() => {
    if (autoplay && autoFile) play(autoFile)
  }, [autoplay, autoFile, turn, play])

  function rate(grade: Grade) {
    if (!current) return
    const t = new Date()
    const next = applyRating(progress, current.id, grade, t)
    update(() => next)
    setNow(t)
    setDone((n) => n + 1)
    setRevealed(false)
    setCurrent(nextCard(deck, next, t))
    setTurn((n) => n + 1)
  }

  function reveal() {
    setNow(new Date())
    setRevealed(true)
  }

  const total = done + remaining(deck, progress, now)
  const pct = total === 0 ? 100 : Math.round((done / total) * 100)

  return (
    <main className="screen study">
      <header className="topbar">
        <span className="counter">
          {done} / {total}
        </span>
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Close">
          ✕
        </button>
      </header>
      <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${pct}%` }} />
      </div>

      {current ? (
        <>
          <CardView key={turn} card={current} revealed={revealed} onPlay={play} />
          {revealed ? (
            <Grades labels={previewLabels(progress.cards[current.id], now)} onRate={rate} />
          ) : (
            <div className="actions">
              <button type="button" className="btn btn-dark btn-wide" onClick={reveal}>
                Show answer
              </button>
            </div>
          )}
        </>
      ) : (
        <Finished deck={deck} progress={progress} now={now} done={done} onExit={onExit} />
      )}
    </main>
  )
}

function Grades({ labels, onRate }: { labels: Record<Grade, string>; onRate(g: Grade): void }) {
  return (
    <div className="grades">
      {GRADES.map(({ grade, name, cls }) => (
        <button key={grade} type="button" className={`grade ${cls}`} onClick={() => onRate(grade)}>
          {name}
          <small>{labels[grade]}</small>
        </button>
      ))}
    </div>
  )
}

function Finished(props: { deck: Deck; progress: Progress; now: Date; done: number; onExit(): void }) {
  const { deck, progress, now, done, onExit } = props
  const at = nextLearningAt(deck, progress, now)
  const reviewed = done === 1 ? '1 card' : `${done} cards`

  if (at !== null) {
    const minutes = Math.max(1, Math.ceil((at - now.getTime()) / 60_000))
    return (
      <div className="face">
        <h2>Next card in {minutes} min</h2>
        <p className="muted">Some words come back later today. Take a break!</p>
        <button type="button" className="btn btn-primary btn-wide" onClick={onExit}>
          Done for now
        </button>
      </div>
    )
  }
  return (
    <div className="face">
      <h2>Done for today 🎉</h2>
      {done > 0 && <p className="muted">You studied {reviewed}. Muito bem!</p>}
      <button type="button" className="btn btn-primary btn-wide" onClick={onExit}>
        Back home
      </button>
    </div>
  )
}
