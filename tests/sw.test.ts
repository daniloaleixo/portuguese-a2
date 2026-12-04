import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const { route } = createRequire(import.meta.url)('../public/sw.js') as {
  route: (url: URL, mode: string, origin: string) => string
}

const origin = 'https://app.example'
const at = (path: string) => new URL(path, origin)

describe('route', () => {
  it('sends navigations to the navigate strategy', () => {
    expect(route(at('/'), 'navigate', origin)).toBe('navigate')
  })
  it('treats Next static files as static', () => {
    expect(route(at('/_next/static/chunks/a.js'), 'no-cors', origin)).toBe('static')
  })
  it('treats audio files as audio', () => {
    expect(route(at('/audio/ptbr_x.mp3'), 'cors', origin)).toBe('audio')
  })
  it('treats the manifest and icons as static', () => {
    expect(route(at('/manifest.webmanifest'), 'cors', origin)).toBe('static')
    expect(route(at('/icon-192.png'), 'no-cors', origin)).toBe('static')
  })
  it('passes cross-origin requests through', () => {
    expect(route(new URL('https://other.example/_next/static/a.js'), 'no-cors', origin)).toBe('passthrough')
  })
  it('passes unknown same-origin paths through', () => {
    expect(route(at('/api/x'), 'cors', origin)).toBe('passthrough')
  })
})
