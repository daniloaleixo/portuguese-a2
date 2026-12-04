// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPlayer } from '@/lib/audio-player'

describe('createPlayer', () => {
  let playSpy: ReturnType<typeof vi.fn>
  let urls: string[]

  beforeEach(() => {
    urls = []
    playSpy = vi.fn(function (this: HTMLMediaElement) {
      return Promise.resolve()
    })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(playSpy as never)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    let n = 0
    URL.createObjectURL = vi.fn(() => {
      const u = `blob:http://localhost/${++n}`
      urls.push(u)
      return u
    })
    URL.revokeObjectURL = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, blob: async () => new Blob(['mp3'], { type: 'audio/mpeg' }) })),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('play fetches /audio/<file> and sets src to the blob URL', async () => {
    const player = createPlayer()
    await player.play('x.mp3')
    expect(fetch).toHaveBeenCalledWith('/audio/x.mp3')
    const el = playSpy.mock.contexts.at(-1) as HTMLAudioElement
    expect(el.src).toBe(urls[0])
    expect(el.src.startsWith('blob:')).toBe(true)
  })

  it('revokes the previous object URL and reuses one element', async () => {
    const player = createPlayer()
    await player.play('a.mp3')
    await player.play('b.mp3')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(urls[0])
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(urls[1])
    expect(new Set(playSpy.mock.contexts).size).toBe(1)
  })

  it('rejects when the clip cannot be fetched', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, blob: async () => new Blob([]) })))
    await expect(createPlayer().play('missing.mp3')).rejects.toThrow()
  })

  it('unlock calls play on the shared element synchronously', async () => {
    const player = createPlayer()
    player.unlock()
    expect(playSpy).toHaveBeenCalledTimes(1)
    const unlocked = playSpy.mock.contexts[0]
    await player.play('x.mp3')
    expect(playSpy.mock.contexts[1]).toBe(unlocked)
  })

  it('unlock never throws, even when play rejects', () => {
    playSpy.mockImplementation(() => Promise.reject(new Error('NotAllowedError')))
    expect(() => createPlayer().unlock()).not.toThrow()
  })
})
