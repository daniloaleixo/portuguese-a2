export type Direction = 'pt-en' | 'en-pt'
export type CardId = string // `${pt.toLowerCase()}|${Direction}`

export interface Word {
  pt: string
  en: string
  pos: string
  gender: '' | 'm' | 'f'
  sentencePt: string
  sentenceEn: string
  topic: string
  wordAudio: string // file names under /audio/
  sentenceAudio: string
}

export interface Deck {
  words: Word[] // already in new-card order
}

export function cardId(word: Pick<Word, 'pt'>, dir: Direction): CardId {
  return `${word.pt.toLowerCase()}|${dir}`
}
