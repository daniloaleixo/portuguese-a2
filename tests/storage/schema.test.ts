import { afterEach, describe, expect, it } from 'vitest'
import { CURRENT_VERSION, emptyProgress, migrate, migrations, ProgressError } from '@/lib/storage/schema'

const card = {
  due: '2026-12-05T10:00:00.000Z', stability: 1.5, difficulty: 5, scheduled_days: 1, learning_steps: 0,
  reps: 1, lapses: 0, state: 2, introducedOn: '2026-12-04',
}
const valid = () => ({ ...emptyProgress(new Date('2026-12-04T10:00:00Z')), cards: { 'casa|pt-en': { ...card } } })

describe('emptyProgress', () => {
  it('has defaults', () => {
    const p = emptyProgress(new Date('2026-12-04T10:00:00Z'))
    expect(p).toEqual({
      schemaVersion: 1, createdAt: '2026-12-04T10:00:00.000Z', cards: {}, studyDays: [],
      settings: { newPerDay: 15, autoplay: true }, lastBackupAt: null,
    })
  })
})

describe('migrate', () => {
  afterEach(() => { delete migrations[0] })

  it('accepts a valid v1 object', () => {
    expect(migrate(valid())).toEqual(valid())
  })
  it('keeps optional last_review', () => {
    const p = valid()
    ;(p.cards['casa|pt-en'] as Record<string, unknown>).last_review = '2026-12-04T09:00:00.000Z'
    expect(migrate(p).cards['casa|pt-en'].last_review).toBe('2026-12-04T09:00:00.000Z')
  })
  it('sorts and dedupes studyDays', () => {
    const p = { ...valid(), studyDays: ['2026-12-04', '2026-12-02', '2026-12-04'] }
    expect(migrate(p).studyDays).toEqual(['2026-12-02', '2026-12-04'])
  })
  it('rejects non-objects and missing version', () => {
    for (const bad of [null, 'x', 5, [], {}, { schemaVersion: 'a' }, { schemaVersion: 1.5 }, { schemaVersion: -1 }]) {
      expect(() => migrate(bad)).toThrow(ProgressError)
    }
  })
  it('rejects a newer version with a readable message', () => {
    expect(() => migrate({ ...valid(), schemaVersion: CURRENT_VERSION + 1 })).toThrow(
      'This backup is from a newer version of the app.',
    )
  })
  it('rejects bad top-level fields', () => {
    const v = valid()
    for (const bad of [
      { ...v, createdAt: 5 }, { ...v, createdAt: 'nope' }, { ...v, cards: 'x' }, { ...v, cards: [] },
      { ...v, studyDays: 'x' }, { ...v, studyDays: [1] }, { ...v, studyDays: ['yesterday'] },
      { ...v, settings: null }, { ...v, settings: { newPerDay: '15', autoplay: true } },
      { ...v, settings: { newPerDay: -1, autoplay: true } }, { ...v, settings: { newPerDay: 1.5, autoplay: true } },
      { ...v, settings: { newPerDay: 15, autoplay: 'yes' } },
      { ...v, lastBackupAt: undefined }, { ...v, lastBackupAt: 5 }, { ...v, lastBackupAt: 'nope' },
    ]) {
      expect(() => migrate(bad)).toThrow(ProgressError)
    }
  })
  it('rejects every kind of malformed card, never dropping it', () => {
    const bads: unknown[] = [
      { ...card, due: 5 }, { ...card, due: 'nope' }, { ...card, stability: '1' }, { ...card, stability: NaN },
      { ...card, difficulty: Infinity }, { ...card, scheduled_days: null }, { ...card, learning_steps: 'a' },
      { ...card, reps: undefined }, { ...card, lapses: {} }, { ...card, state: 4 }, { ...card, state: -1 },
      { ...card, state: 1.5 }, { ...card, state: '2' }, { ...card, last_review: 5 }, { ...card, last_review: 'nope' },
      { ...card, introducedOn: 5 }, { ...card, introducedOn: 'today' }, null, 'x', [],
    ]
    for (const bad of bads) {
      const p = { ...valid(), cards: { 'casa|pt-en': { ...card }, 'bad|pt-en': bad } }
      expect(() => migrate(p), JSON.stringify(bad)).toThrow(ProgressError)
    }
  })
  it('chains migration steps from older versions', () => {
    migrations[0] = (raw) => {
      const r = raw as Record<string, unknown>
      const { words, ...rest } = r
      void words
      return { ...rest, schemaVersion: 1, cards: r.words }
    }
    const old = { ...valid(), schemaVersion: 0, words: { 'casa|pt-en': { ...card } } } as Record<string, unknown>
    delete old.cards
    expect(migrate(old)).toEqual(valid())
  })
  it('fails when a needed migration step is missing', () => {
    expect(() => migrate({ ...valid(), schemaVersion: 0 })).toThrow(ProgressError)
  })
})
