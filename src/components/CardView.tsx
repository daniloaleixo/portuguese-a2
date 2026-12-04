'use client'

import type { QueueCard } from '@/lib/srs/queue'
import type { Word } from '@/lib/deck/types'

type Props = {
  card: QueueCard
  revealed: boolean
  onPlay(file: string): void
}

/** "noun (f)", "verb", ... */
export function posLabel(word: Word): string {
  return word.pos === 'noun' && word.gender ? `noun (${word.gender})` : word.pos
}

function Speaker({ file, label, onPlay }: { file: string; label: string; onPlay(file: string): void }) {
  return (
    <button type="button" className="spk" onClick={() => onPlay(file)} aria-label={label}>
      🔊
    </button>
  )
}

function Headword({ word, onPlay }: { word: Word; onPlay(file: string): void }) {
  const gender = word.pos === 'noun' && word.gender ? `g-${word.gender}` : undefined
  return (
    <div className="word" lang="pt-BR">
      <span className={gender}>{word.pt}</span>
      <Speaker file={word.wordAudio} label="Play word" onPlay={onPlay} />
    </div>
  )
}

export function CardView({ card, revealed, onPlay }: Props) {
  const { word, dir } = card

  if (dir === 'en-pt') {
    return (
      <div className="face">
        <div className={revealed ? 'en en-muted' : 'en'}>{word.en}</div>
        {!revealed && <div className="meta">{posLabel(word)} · say it in Portuguese</div>}
        {revealed && (
          <>
            <Headword word={word} onPlay={onPlay} />
            <div className="meta">{posLabel(word)}</div>
            <Sentence word={word} onPlay={onPlay} />
          </>
        )}
      </div>
    )
  }

  return (
    <div className="face">
      <Headword word={word} onPlay={onPlay} />
      <div className="meta">{posLabel(word)}</div>
      {revealed && (
        <>
          <div className="en">{word.en}</div>
          <Sentence word={word} onPlay={onPlay} />
        </>
      )}
    </div>
  )
}

function Sentence({ word, onPlay }: { word: Word; onPlay(file: string): void }) {
  return (
    <>
      <div className="sent" lang="pt-BR">
        {word.sentencePt}
        <Speaker file={word.sentenceAudio} label="Play sentence" onPlay={onPlay} />
      </div>
      <div className="tr">{word.sentenceEn}</div>
    </>
  )
}
