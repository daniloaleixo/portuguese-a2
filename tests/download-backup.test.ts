// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveBackup } from '@/lib/download-backup'
import { emptyProgress, type Progress } from '@/lib/storage/schema'

const NOW = new Date('2026-12-04T10:00:00Z')

function setup() {
  let state = emptyProgress(new Date('2026-12-01T10:00:00Z'))
  const update = vi.fn((fn: (p: Progress) => Progress) => {
    state = fn(state)
  })
  return { get state() { return state }, update }
}

describe('saveBackup', () => {
  let click: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] })
    vi.setSystemTime(NOW)
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    // @ts-expect-error test cleanup of optional APIs
    delete navigator.share
    // @ts-expect-error test cleanup of optional APIs
    delete navigator.canShare
  })

  it('shares a JSON file when the browser can share files, then records the backup', async () => {
    const share = vi.fn(async () => {})
    Object.assign(navigator, { canShare: () => true, share })
    const s = setup()
    await expect(saveBackup(s.state, s.update)).resolves.toBe(true)
    const file = (share.mock.calls[0] as unknown as [{ files: File[] }])[0].files[0]
    expect(file.name).toMatch(/^portugues-progress-\d{4}-\d{2}-\d{2}\.json$/)
    expect(file.type).toBe('application/json')
    expect(click).not.toHaveBeenCalled()
    expect(s.state.lastBackupAt).toBe(NOW.toISOString())
  })

  it('does not record a backup when she cancels the share sheet', async () => {
    Object.assign(navigator, {
      canShare: () => true,
      share: vi.fn(async () => {
        throw new DOMException('cancelled', 'AbortError')
      }),
    })
    const s = setup()
    await expect(saveBackup(s.state, s.update)).resolves.toBe(false)
    expect(s.update).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })

  it('falls back to a download link when sharing files is unsupported', async () => {
    const s = setup()
    await expect(saveBackup(s.state, s.update)).resolves.toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
    const a = click.mock.contexts[0] as HTMLAnchorElement
    expect(a.download).toMatch(/\.json$/)
    expect(a.href).toBe('blob:x')
    expect(s.state.lastBackupAt).toBe(NOW.toISOString())
  })

  it('falls back to a download link when sharing fails for another reason', async () => {
    Object.assign(navigator, {
      canShare: () => true,
      share: vi.fn(async () => {
        throw new DOMException('no', 'NotAllowedError')
      }),
    })
    const s = setup()
    await expect(saveBackup(s.state, s.update)).resolves.toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
  })
})
