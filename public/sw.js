const CACHE_NAME = 'ibis-fleet-shell-v2'
const CORE_ASSETS = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png']
const SUPABASE_API_PATH = /^\/(?:auth|rest|storage|functions|realtime)\/v1(?:\/|$)/

function isSupabaseRequest(url) {
  return /\.supabase\.(?:co|in)$/i.test(url.hostname) || SUPABASE_API_PATH.test(url.pathname)
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await cache.addAll(CORE_ASSETS)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys()
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('ibis-fleet-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || isSupabaseRequest(url)) return

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    let response
    try {
      response = await fetch(request)
    } catch (networkError) {
      const cachedResponse = await cache.match(request)
      if (cachedResponse) return cachedResponse
      if (request.mode === 'navigate') {
        const appShell = await cache.match('/')
        if (appShell) return appShell
      }
      throw networkError
    }

    if (response.ok && response.type !== 'opaque') {
      try {
        await cache.put(request, response.clone())
      } catch (cacheError) {
        console.error('Unable to cache the network response.', cacheError)
      }
    }
    return response
  })())
})
