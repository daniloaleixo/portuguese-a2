import { describe, expect, test } from 'vitest'
import { parseTsv } from '@/lib/deck/parse'
import { cardId } from '@/lib/deck/types'

const H = 'pt\ten\tpos\tgender\tsentence_pt\tsentence_en'
const file = (...rows: string[]) => [H, ...rows].join('\n') + '\n'
const row = (pt: string, pos = 'noun', gender = 'm', s = 'Frase aqui.') => [pt, 'x', pos, gender, s, 'Sentence.'].join('\t')
const errs = (text: string) => parseTsv('01-core.tsv', text).errors

describe('parseTsv', () => {
  test('valid file', () => {
    const r = parseTsv('02-verbs.tsv', file(row('o gelado'), '', row('falar', 'verb', '')))
    expect(r.errors).toEqual([])
    expect(r.rows).toHaveLength(2)
    expect(r.rows[0]).toEqual({ pt: 'o gelado', en: 'x', pos: 'noun', gender: 'm', sentencePt: 'Frase aqui.', sentenceEn: 'Sentence.', topic: 'verbs' })
  })
  test('bad header', () => expect(errs('a\tb\n').length).toBe(1))
  test('wrong field count', () => expect(errs(file('a\tb')).length).toBe(1))
  test('unknown pos', () => expect(errs(file(row('x', 'foo', ''))).length).toBe(1))
  test('noun without gender', () => expect(errs(file(row('casa', 'noun', '')))).toHaveLength(1))
  test('non-noun with gender', () => expect(errs(file(row('falar', 'verb', 'm')))).toHaveLength(1))
  test('o autocarro', () => expect(errs(file(row('o autocarro')))).toHaveLength(1))
  test('estou a comer', () => expect(errs(file(row('comer', 'verb', '', 'Estou a comer.')))).toHaveLength(1))
  test('accented boundaries behave like Python', () => {
    expect(errs(file(row('o telemóvel')))).toHaveLength(1)
    expect(errs(file(row('o bebé')))).toHaveLength(1)
    expect(errs(file(row('o pequeno-almoço')))).toHaveLength(1)
    expect(errs(file(row('o factoide')))).toEqual([])
    expect(errs(file(row('a casa', 'noun', 'f', 'Estou a casa.')))).toEqual([])
  })
  test('o gelado is fine', () => expect(errs(file(row('o gelado')))).toEqual([]))
})

test('cardId', () => {
  const w = { pt: 'Se Lembrar' } as never
  expect(cardId(w, 'en-pt')).toBe('se lembrar|en-pt')
})
