import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildPrecache, writeServiceWorker } from '../scripts/sw-manifest'

let dir: string
const touch = (rel: string, body = 'x') => {
  const f = path.join(dir, rel)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, body)
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-'))
  touch('index.html')
  touch('_next/static/chunks/a.js')
  touch('_next/static/chunks/sub/b.css')
  touch('manifest.webmanifest')
  touch('icon-192.png')
  touch('audio/ptbr_x.mp3')
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('buildPrecache', () => {
  it('lists / , static files, manifest and icons, never audio', () => {
    const { urls } = buildPrecache(dir)
    expect(urls).toEqual(['/', '/_next/static/chunks/a.js', '/_next/static/chunks/sub/b.css', '/icon-192.png', '/manifest.webmanifest'])
  })
  it('changes the build id when the file list changes', () => {
    const a = buildPrecache(dir).buildId
    expect(buildPrecache(dir).buildId).toBe(a)
    touch('_next/static/chunks/c.js')
    expect(buildPrecache(dir).buildId).not.toBe(a)
  })
  it('changes the build id when a file changes content but not name', () => {
    const a = buildPrecache(dir).buildId
    touch('_next/static/chunks/a.js', 'y')
    expect(buildPrecache(dir).buildId).not.toBe(a)
    touch('index.html', 'new page')
    const b = buildPrecache(dir).buildId
    touch('index.html', 'newer page')
    expect(buildPrecache(dir).buildId).not.toBe(b)
  })
  it('ignores audio content for the build id', () => {
    const a = buildPrecache(dir).buildId
    touch('audio/ptbr_x.mp3', 'other')
    expect(buildPrecache(dir).buildId).toBe(a)
  })
  it('writes sw.js with both placeholders replaced', () => {
    const tpl = path.join(dir, 'tpl.js')
    fs.writeFileSync(tpl, 'const L = self.__PRECACHE; const B = self.__BUILD_ID')
    const { buildId } = writeServiceWorker(dir, tpl)
    const out = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8')
    expect(out).toContain('"/_next/static/chunks/a.js"')
    expect(out).toContain(JSON.stringify(buildId))
    expect(out).not.toContain('__')
  })
})
