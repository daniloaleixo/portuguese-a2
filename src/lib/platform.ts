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

/** iOS browsers other than Safari (Chrome, Firefox, Edge...). Only Safari can add to the home screen. */
export function isIosNonSafari(userAgent: string): boolean {
  return /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(userAgent)
}

/** True when the page runs in iOS (any browser) outside the installed home-screen app. */
export function needsIosInstall(env: PlatformEnv): boolean {
  if (!isIos(env.userAgent, env.maxTouchPoints)) return false
  return !(env.standalone === true || env.displayModeStandalone)
}
