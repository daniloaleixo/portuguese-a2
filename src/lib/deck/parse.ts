import type { Word } from './types'

const COLUMNS = ['pt', 'en', 'pos', 'gender', 'sentence_pt', 'sentence_en']
const POS = new Set(['noun', 'verb', 'adj', 'adv', 'pron', 'det', 'prep', 'conj', 'num', 'interj', 'phrase'])

// Unicode-aware word boundaries: JS \b without /u treats accented letters as non-word.
const B = String.raw`(?<![\p{L}\p{N}_])`
const E = String.raw`(?![\p{L}\p{N}_])`
const W = String.raw`[\p{L}\p{N}_]`

// Port of EUROPEAN in scripts/build_deck.py. Keep in sync.
const EUROPEAN_SOURCES = [
  `autocarros?`, `comboios?`, `telemóve(?:l|is)`, `pequeno-almoço`,
  `factos?`, `actividades?`,
].map((p) => `${B}${p}${E}`)
  .concat([`${B}académic`, `${B}ecrãs?${E}`, `${B}equipas?${E}`])
  .concat([`casa de banho`, `chávenas?`, `raparigas?`, `miúdos?`, `paragens?`, `carta de condução`, `sumos?`]
    .map((p) => `${B}${p}${E}`))
  .concat([`${B}frigorífico`])
  .concat([`${B}(?:estou|estás|está|estamos|estão|estava|estavam) a ${W}+(?:ar|er|ir)${E}`])
  .concat([`${B}econ[óo]mic`])
  .concat([`ténis`, `bebé`, `contacto`].map((p) => `${B}${p}${E}`))

export const EUROPEAN = EUROPEAN_SOURCES.map((s) => new RegExp(s, 'u'))

export type ParsedRow = Omit<Word, 'wordAudio' | 'sentenceAudio'>

export function parseTsv(
  fileName: string,
  text: string,
): { rows: ParsedRow[]; errors: string[]; wheres: string[] } {
  const rows: ParsedRow[] = []
  const wheres: string[] = []
  const errors: string[] = []
  const topic = fileName.replace(/\.[^.]*$/, '').replace(/^\d+-/, '')
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''))
  if (lines.at(-1) === '') lines.pop()

  const header = lines.length ? lines[0].split('\t') : null
  if (!header || header.join('\t') !== COLUMNS.join('\t')) {
    errors.push(`${fileName}: bad header ${JSON.stringify(header)}`)
    return { rows, errors, wheres }
  }
  for (let i = 1; i < lines.length; i++) {
    const where = `${fileName}:${i + 1}`
    const fields = lines[i].split('\t')
    if (!fields.some((f) => f)) continue
    if (fields.length !== COLUMNS.length) {
      errors.push(`${where}: ${fields.length} fields, expected ${COLUMNS.length}`)
      continue
    }
    const [pt, en, pos, gender, sentencePt, sentenceEn] = fields.map((x) => x.trim())
    for (const [key, v] of [['pt', pt], ['en', en], ['pos', pos], ['sentence_pt', sentencePt], ['sentence_en', sentenceEn]]) {
      if (!v) errors.push(`${where}: empty ${key}`)
    }
    if (!POS.has(pos)) errors.push(`${where}: unknown pos '${pos}'`)
    if (pos === 'noun' && gender !== 'm' && gender !== 'f') errors.push(`${where}: noun '${pt}' needs gender m/f`)
    if (pos !== 'noun' && gender) errors.push(`${where}: '${pt}' is not a noun but has gender`)
    const haystack = `${pt} ${sentencePt}`.toLowerCase()
    for (const re of EUROPEAN) {
      if (re.test(haystack)) errors.push(`${where}: European Portuguese (${re.source}): ${pt} / ${sentencePt}`)
    }
    rows.push({ pt, en, pos, gender: gender as Word['gender'], sentencePt, sentenceEn, topic })
    wheres.push(where)
  }
  return { rows, errors, wheres }
}
