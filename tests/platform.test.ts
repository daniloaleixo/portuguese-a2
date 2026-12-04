import { describe, expect, it } from 'vitest'
import { isIosNonSafari, needsIosInstall } from '@/lib/platform'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1'
const IPHONE_FIREFOX =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/130.0 Mobile/15E148 Safari/605.1.15'
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'

const base = { maxTouchPoints: 5, standalone: undefined, displayModeStandalone: false }

describe('needsIosInstall', () => {
  it('true for iPhone Safari, not standalone', () => {
    expect(needsIosInstall({ ...base, userAgent: IPHONE_SAFARI, standalone: false })).toBe(true)
  })
  it('false for iPhone standalone', () => {
    expect(needsIosInstall({ ...base, userAgent: IPHONE_SAFARI, standalone: true })).toBe(false)
  })
  it('false when display-mode is standalone', () => {
    expect(needsIosInstall({ ...base, userAgent: IPHONE_SAFARI, displayModeStandalone: true })).toBe(false)
  })
  it('true for iPadOS posing as Macintosh with touch', () => {
    expect(needsIosInstall({ ...base, userAgent: MAC })).toBe(true)
  })
  it('false for desktop Mac without touch', () => {
    expect(needsIosInstall({ ...base, userAgent: MAC, maxTouchPoints: 0 })).toBe(false)
  })
  it('false for Android Chrome', () => {
    expect(needsIosInstall({ ...base, userAgent: ANDROID })).toBe(false)
  })
  it('true for iPhone Chrome', () => {
    expect(needsIosInstall({ ...base, userAgent: IPHONE_CHROME })).toBe(true)
  })
})

describe('isIosNonSafari', () => {
  it('detects CriOS and FxiOS', () => {
    expect(isIosNonSafari(IPHONE_CHROME)).toBe(true)
    expect(isIosNonSafari(IPHONE_FIREFOX)).toBe(true)
    expect(isIosNonSafari('... EdgiOS/130 ...')).toBe(true)
    expect(isIosNonSafari('... GSA/300.0 Mobile/15E148 Safari/604.1')).toBe(true)
    expect(isIosNonSafari('... Mobile/15E148 DuckDuckGo/7 Safari/605.1.15')).toBe(true)
  })
  it('false for Safari, Android and Mac', () => {
    expect(isIosNonSafari(IPHONE_SAFARI)).toBe(false)
    expect(isIosNonSafari(ANDROID)).toBe(false)
    expect(isIosNonSafari(MAC)).toBe(false)
  })
})
