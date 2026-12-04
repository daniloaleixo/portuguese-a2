// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProgress } from '@/components/useProgress'
import { emptyProgress, STORAGE_KEY } from '@/lib/storage/schema'

describe('useProgress', () => {
  let persist: ReturnType<typeof vi.fn>

  beforeEach(() => {
    localStorage.clear()
    persist = vi.fn(async () => true)
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('first render is not ready and does not touch localStorage; ready after the effect', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem')
    const renders: Array<{ ready: boolean; calls: number }> = []
    const { result } = renderHook(() => {
      const r = useProgress()
      renders.push({ ready: r.ready, calls: getItem.mock.calls.length })
      return r
    })
    expect(renders[0]).toEqual({ ready: false, calls: 0 })
    expect(result.current.ready).toBe(true)
    expect(result.current.progress?.settings.newPerDay).toBe(15)
    expect(result.current.error).toBeNull()
  })

  it('in StrictMode reads storage once and saves nothing before an update', () => {
    const saved = { ...emptyProgress(new Date('2026-12-01T10:00:00Z')), studyDays: ['2026-12-01'] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    const getItem = vi.spyOn(Storage.prototype, 'getItem')
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const { result } = renderHook(() => useProgress(), { reactStrictMode: true })
    expect(result.current.ready).toBe(true)
    expect(result.current.progress?.studyDays).toEqual(['2026-12-01'])
    expect(getItem).toHaveBeenCalledTimes(1)
    expect(setItem).not.toHaveBeenCalled()
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('loads saved progress', () => {
    const saved = { ...emptyProgress(new Date('2026-12-01T10:00:00Z')), studyDays: ['2026-12-01'] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    const { result } = renderHook(() => useProgress())
    expect(result.current.progress?.studyDays).toEqual(['2026-12-01'])
  })

  it('update persists to localStorage', () => {
    const { result } = renderHook(() => useProgress())
    act(() => result.current.update((p) => ({ ...p, settings: { ...p.settings, newPerDay: 30 } })))
    expect(result.current.progress?.settings.newPerDay).toBe(30)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.newPerDay).toBe(30)
  })

  it('asks for persistent storage once, after loading', () => {
    const { result } = renderHook(() => useProgress())
    act(() => result.current.update((p) => ({ ...p, lastBackupAt: null })))
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('reports rescued data', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const { result } = renderHook(() => useProgress())
    expect(result.current.rescuedKey).toMatch(/^ptbr-flashcards\.rescued-/)
    expect(result.current.progress).not.toBeNull()
  })

  it('when loading fails it shows the error and never saves', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const { result } = renderHook(() => useProgress())
    expect(result.current.ready).toBe(true)
    expect(result.current.progress).toBeNull()
    expect(result.current.error).toMatch(/couldn't read your saved progress/i)
    setItem.mockClear()
    act(() => result.current.update((p) => p))
    expect(setItem).not.toHaveBeenCalled()
    expect(persist).not.toHaveBeenCalled()
  })

  it('a throwing getItem gives a generic error and never saves', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const { result } = renderHook(() => useProgress())
    expect(result.current.error).toBe("We couldn't open your saved progress. Nothing was changed.")
    act(() => result.current.update((p) => p))
    expect(setItem).not.toHaveBeenCalled()
  })

  it('a failing save keeps the change in memory and shows an error', () => {
    const { result } = renderHook(() => useProgress())
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    act(() => result.current.update((p) => ({ ...p, settings: { ...p.settings, autoplay: false } })))
    expect(result.current.progress?.settings.autoplay).toBe(false)
    expect(result.current.error).toBe("Couldn't save your progress on this device.")
  })
})
