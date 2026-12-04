let registered = false

// Registers the offline service worker. No-op in development and where unsupported.
export function registerSw(): void {
  if (registered) return
  if (process.env.NODE_ENV !== 'production') return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  registered = true
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // Offline support is best-effort; the app works without it.
  })
}
