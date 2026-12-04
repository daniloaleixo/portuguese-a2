// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Home } from '@/components/Home'
import { Settings } from '@/components/Settings'
import { Study } from '@/components/Study'
import type { Deck, Word } from '@/lib/deck/types'
import { emptyProgress } from '@/lib/storage/schema'

const w = (pt: string): Word => ({
  pt, en: pt + '-en', pos: 'noun', gender: '', sentencePt: '', sentenceEn: '', topic: 't', wordAudio: '', sentenceAudio: '',
})
const deck: Deck = { words: ['casa', 'gato', 'mesa'].map(w) }
const NOW = new Date('2026-12-04T10:00:00Z')
const progress = () => emptyProgress(new Date('2026-12-01T10:00:00Z'))
const rescued = [{ key: 'ptbr-flashcards.rescued-2026-12-01T10:00:00.000Z', raw: '{oops' }]
const noop = () => {}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  // @ts-expect-error test cleanup of optional APIs
  delete navigator.share
  // @ts-expect-error test cleanup of optional APIs
  delete navigator.canShare
})

describe('Home rescue banner', () => {
  const home = (isRescued: boolean) =>
    render(createElement(Home, { deck, progress: progress(), update: noop, rescued: isRescued, onStudy: noop, onSettings: noop }))

  it('tells her to save the rescued data from Settings while rescue copies exist', () => {
    home(true)
    expect(screen.getByRole('alert').textContent).toBe(
      "We couldn't read some saved progress. A copy was kept on this device. Go to Settings → Save rescued data and send the file to Danilo.",
    )
  })
  it('is hidden when there are no rescue copies', () => {
    home(false)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Settings', () => {
  const settings = (r = rescued, update = vi.fn()) =>
    render(createElement(Settings, { progress: progress(), update, rescued: r, onBack: noop }))

  it('shows "Save rescued data" only while rescue copies exist', () => {
    settings([])
    expect(screen.queryByRole('button', { name: 'Save rescued data' })).toBeNull()
    cleanup()
    settings()
    expect(screen.getByRole('button', { name: 'Save rescued data' })).toBeTruthy()
  })

  it('shares the rescued data file', async () => {
    const share = vi.fn(async () => {})
    Object.assign(navigator, { canShare: () => true, share })
    settings()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save rescued data' })))
    const file = (share.mock.calls[0] as unknown as [{ files: File[] }])[0].files[0]
    expect(file.name).toMatch(/^portugues-rescued-\d{4}-\d{2}-\d{2}\.json$/)
    expect(JSON.parse(await file.text())).toEqual({ rescued })
  })

  it('says the backup failed, and records nothing, when sharing fails', async () => {
    Object.assign(navigator, {
      canShare: () => true,
      share: vi.fn(async () => {
        throw new DOMException('no', 'NotAllowedError')
      }),
    })
    const update = vi.fn()
    settings([], update)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back up progress' })))
    expect(screen.getByRole('alert').textContent).toBe("Couldn't save the backup. Try again.")
    expect(update).not.toHaveBeenCalled()
  })
})

describe('Study double tap', () => {
  function Harness() {
    const [p, setP] = useState(progress)
    const player = { unlock: noop, play: async () => {} }
    return createElement(Study, { deck, progress: p, update: (fn) => setP(fn), player, onExit: noop })
  }

  it('ignores "Show answer" within 300 ms of a rating', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    render(createElement(Harness))
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }))
    vi.setSystemTime(NOW.getTime() + 1000)
    fireEvent.click(screen.getByRole('button', { name: /Good/ }))
    vi.setSystemTime(NOW.getTime() + 1100)
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }))
    expect(screen.queryByRole('button', { name: /Good/ })).toBeNull()
    vi.setSystemTime(NOW.getTime() + 1400)
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }))
    expect(screen.getByRole('button', { name: /Good/ })).toBeTruthy()
  })
})
