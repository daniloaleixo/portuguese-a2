/* global self, caches, module */
/* Offline service worker. Plain JS: it is served as-is from public/. */

// Both placeholders are replaced at build time by scripts/sw-manifest.ts.
const PRECACHE = (typeof self !== 'undefined' && self.__PRECACHE) || []
const BUILD_ID = (typeof self !== 'undefined' && self.__BUILD_ID) || 'dev'
const APP_CACHE = 'app-' + BUILD_ID
const AUDIO_CACHE = 'audio-v1'
const NAVIGATE_TIMEOUT_MS = 3000

// Decides which strategy handles a request. Pure, so tests can import it.
function route(url, mode, origin) {
  if (url.origin !== origin) return 'passthrough'
  if (mode === 'navigate') return 'navigate'
  const p = url.pathname
  if (p.startsWith('/audio/')) return 'audio'
  if (
    p.startsWith('/_next/static/') ||
    p === '/manifest.webmanifest' ||
    p === '/apple-touch-icon.png' ||
    p === '/icon.svg' ||
    /^\/icon-\d+\.png$/.test(p)
  ) {
    return 'static'
  }
  return 'passthrough'
}

if (typeof module !== 'undefined') module.exports = { route }

async function putIfOk(cache, request, response) {
  if (response && response.status === 200) {
    try {
      await cache.put(request, response.clone())
    } catch {
      // Quota or similar: still return the network response.
    }
  }
  return response
}

async function install() {
  const cache = await caches.open(APP_CACHE)
  // '/' must succeed; bypass the HTTP cache so it matches this build.
  const page = await fetch('/', { cache: 'reload' })
  if (page.status !== 200) throw new Error('Could not cache / (' + page.status + ')')
  await cache.put('/', page)
  // One missing asset must not fail the whole install.
  await Promise.allSettled(PRECACHE.filter((u) => u !== '/').map(async (u) => putIfOk(cache, u, await fetch(u))))
}

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    fetch(request).then(
      (r) => {
        clearTimeout(timer)
        resolve(r)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

async function navigate(request) {
  const cache = await caches.open(APP_CACHE)
  try {
    const response = await fetchWithTimeout(request, NAVIGATE_TIMEOUT_MS)
    const key = new URL(request.url).pathname === '/' ? '/' : request
    await putIfOk(cache, key, response)
    return response
  } catch (err) {
    const cached = (await cache.match(request)) || (await cache.match('/'))
    if (cached) return cached
    throw err
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  // On a network failure with nothing cached, this rejects; callers cope.
  return putIfOk(cache, request, await fetch(request))
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('install', (event) => {
    event.waitUntil(install().then(() => self.skipWaiting()))
  })

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((names) => Promise.all(names.filter((n) => n.startsWith('app-') && n !== APP_CACHE).map((n) => caches.delete(n))))
        .then(() => self.clients.claim()),
    )
  })

  self.addEventListener('fetch', (event) => {
    const { request } = event
    if (request.method !== 'GET') return
    const kind = route(new URL(request.url), request.mode, self.location.origin)
    if (kind === 'navigate') event.respondWith(navigate(request))
    else if (kind === 'static') event.respondWith(cacheFirst(request, APP_CACHE))
    else if (kind === 'audio') event.respondWith(cacheFirst(request, AUDIO_CACHE))
  })
}
