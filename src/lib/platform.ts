export type PlatformEnv = {
  userAgent: string
  maxTouchPoints: number
  standalone: boolean | undefined
  displayModeStandalone: boolean
}

function isIos(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true
  // iPadOS reports a Macintosh user agent but has a touch screen.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1
}

/**
 * iOS browsers other than Safari (Chrome, Firefox, Edge...) and in-app browsers (Instagram, Gmail...),
 * which on iPhone/iPad have no `Safari/` token. Only Safari can add to the home screen.
 * The home-screen app also lacks `Safari/`, but it never reaches this check: needsIosInstall is false there.
 */
export function isIosNonSafari(userAgent: string): boolean {
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(userAgent)) return true
  return /iPhone|iPad|iPod/.test(userAgent) && !/Safari\//.test(userAgent)
}

/** True when the page runs in iOS (any browser) outside the installed home-screen app. */
export function needsIosInstall(env: PlatformEnv): boolean {
  if (!isIos(env.userAgent, env.maxTouchPoints)) return false
  return !(env.standalone === true || env.displayModeStandalone)
}
