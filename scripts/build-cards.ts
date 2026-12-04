import fs from 'node:fs'
import path from 'node:path'
import { audioName } from '../src/lib/deck/audio-name'
import { mergeOrder } from '../src/lib/deck/order'
import { parseTsv } from '../src/lib/deck/parse'
import type { Deck, Word } from '../src/lib/deck/types'

const ROOT = path.resolve(__dirname, '..')
const WORDS_DIR = path.join(ROOT, 'data', 'words')
const ORDER_FILE = path.join(ROOT, 'data', 'order.txt')
const AUDIO_DIR = path.join(ROOT, 'public', 'audio')
const OUT_FILE = path.join(ROOT, 'src', 'generated', 'deck.json')

function fail(errors: string[]): never {
  for (const e of errors) console.error(`ERROR ${e}`)
  process.exit(1)
}

const files = fs.readdirSync(WORDS_DIR).filter((f) => f.endsWith('.tsv')).sort()
if (files.length === 0) fail([`no .tsv files in ${path.relative(ROOT, WORDS_DIR)}`])
const errors: string[] = []
const byTopic: Omit<Word, 'wordAudio' | 'sentenceAudio'>[][] = []
const seen = new Map<string, string>()
for (const file of files) {
  const { rows, errors: errs, wheres } = parseTsv(file, fs.readFileSync(path.join(WORDS_DIR, file), 'utf8'))
  errors.push(...errs)
  rows.forEach((row, i) => {
    const key = row.pt.toLowerCase()
    const first = seen.get(key)
    if (first) errors.push(`${wheres[i]}: duplicate '${row.pt}' (first at ${first})`)
    else seen.set(key, wheres[i])
  })
  byTopic.push(rows)
}
if (errors.length) fail(errors)

const existing = fs.existsSync(ORDER_FILE)
  ? fs.readFileSync(ORDER_FILE, 'utf8').split('\n').filter(Boolean)
  : []
const order = mergeOrder(existing, byTopic.map((rows) => rows.map((r) => r.pt)))
if (order.join('\n') !== existing.join('\n')) {
  if (process.env.VERCEL) fail(['data/order.txt is stale: run npm run cards and commit it'])
  fs.writeFileSync(ORDER_FILE, order.join('\n') + '\n')
}

const byHeadword = new Map(byTopic.flat().map((r) => [r.pt.toLowerCase(), r]))
const words: Word[] = order.map((h) => {
  const r = byHeadword.get(h)!
  return { ...r, wordAudio: audioName(r.pt), sentenceAudio: audioName(r.sentencePt) }
})
for (const w of words) {
  for (const name of [w.wordAudio, w.sentenceAudio]) {
    if (!fs.existsSync(path.join(AUDIO_DIR, name))) errors.push(`missing audio public/audio/${name} for '${w.pt}'`)
  }
}
if (errors.length) fail(errors)

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true })
fs.writeFileSync(OUT_FILE, JSON.stringify({ words } satisfies Deck))
console.log(`deck: ${words.length} words`)
