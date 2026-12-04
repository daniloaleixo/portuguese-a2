import { describe, expect, it } from 'vitest'
import { backupFile, parseBackup, rescuedFile } from '@/lib/storage/backup'
import { emptyProgress, ProgressError } from '@/lib/storage/schema'

const p = emptyProgress(new Date('2026-12-04T10:00:00Z'))
p.cards['casa|pt-en'] = {
  due: '2026-12-05T10:00:00.000Z', stability: 1.5, difficulty: 5, scheduled_days: 1, learning_steps: 0,
  reps: 1, lapses: 0, state: 2, last_review: '2026-12-04T10:00:00.000Z', introducedOn: '2026-12-04',
}
p.studyDays = ['2026-12-04']

describe('backup', () => {
  it('names the file by local date', () => {
    expect(backupFile(p, new Date(2026, 11, 4, 15)).filename).toBe('portugues-progress-2026-12-04.json')
  })
  it('uses the local calendar date at 01:30, not the study day', () => {
    expect(backupFile(p, new Date(2026, 11, 4, 1, 30)).filename).toBe('portugues-progress-2026-12-04.json')
  })
  it('round-trips', () => {
    const { json } = backupFile(p, new Date())
    expect(parseBackup(json)).toEqual(p)
    expect(json).toContain('\n  ')
  })
  it('rejects non-backups with a readable message', () => {
    for (const bad of ['hello', '{}', '{"schemaVersion":1,"cards":"x"}', '[]', 'null']) {
      expect(() => parseBackup(bad)).toThrow(ProgressError)
    }
    expect(() => parseBackup('hello')).toThrow("This file isn't a progress backup.")
    expect(() => parseBackup('{}')).toThrow("This file isn't a progress backup.")
  })
  it('rejects a newer backup', () => {
    expect(() => parseBackup(JSON.stringify({ ...p, schemaVersion: 2 }))).toThrow(
      'This backup is from a newer version of the app.',
    )
  })
  it('rejects the whole file when one card is malformed', () => {
    const bad = { ...p, cards: { ...p.cards, 'x|pt-en': { ...p.cards['casa|pt-en'], state: 7 } } }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(ProgressError)
  })
})

describe('rescuedFile', () => {
  it('names the file by local date and holds the raw strings verbatim', () => {
    const rescued = [{ key: 'ptbr-flashcards.rescued-2026-12-01T10:00:00.000Z', raw: '{oops' }]
    const f = rescuedFile(rescued, new Date(2026, 11, 4, 1, 30))
    expect(f.filename).toBe('portugues-rescued-2026-12-04.json')
    expect(JSON.parse(f.json)).toEqual({ rescued })
  })
})
