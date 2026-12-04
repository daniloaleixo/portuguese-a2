/* global self, caches, module */
/* Offline service worker. Plain JS: it is served as-is from public/. */

const APP_CACHE = 'app-v1'
const AUDIO_CACHE = 'audio-v1'
const OPTIONAL_ASSETS = ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/icon.svg']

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
  if (response && response.ok) await cache.put(request, response.clone())
  return response
}

async function install() {
  const cache = await caches.open(APP_CACHE)
  const page = await fetch('/')
  if (!page.ok) throw new Error('Could not cache / (' + page.status + ')')
  const html = await page.clone().text()
  await cache.put('/', page)
  const staticUrls = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || [])
  const urls = [...staticUrls, ...OPTIONAL_ASSETS]
  // One missing optional asset must not fail the whole install.
  await Promise.allSettled(urls.map(async (u) => putIfOk(cache, u, await fetch(u))))
}

async function navigate(request) {
  const cache = await caches.open(APP_CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) {
      const key = new URL(request.url).pathname === '/' ? '/' : request
      await cache.put(key, response.clone())
    }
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
        .then((names) => Promise.all(names.filter((n) => n !== APP_CACHE && n !== AUDIO_CACHE).map((n) => caches.delete(n))))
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
