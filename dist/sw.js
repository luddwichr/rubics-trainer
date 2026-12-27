const PREFIX = 'wuerfelmaus-'
const CACHE = `${PREFIX}v1`
const PAGE = './'
// js/speech.js keeps the recordings in here
const AUDIO_CACHE = `${PREFIX}audio`
// Every file of the app except the recordings, so it works offline.
// e2e/offline.spec.ts checks that no file in dist is missing.
const ASSETS = [
  PAGE,
  './app.css',
  './fonts/andika-latin-400-normal.woff2',
  './fonts/andika-latin-700-normal.woff2',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './js/butterfly.js',
  './js/clips.js',
  './js/cube-view.js',
  './js/cube.js',
  './js/flight.js',
  './js/game.js',
  './js/guide.js',
  './js/lessons.js',
  './js/main.js',
  './js/pick.js',
  './js/raven.js',
  './js/renderer.js',
  './js/scan-colors.js',
  './js/solver.js',
  './js/speech.js',
  './js/store.js',
  './js/texts.js',
  './js/trick-card.js',
  './js/ui.js',
  './js/views/about.js',
  './js/views/cheatsheet.js',
  './js/views/home.js',
  './js/views/journey.js',
  './js/views/my-cube.js',
  './js/views/play.js',
  './js/views/settings.js',
  './manifest.webmanifest',
  './mouse.svg',
  './picnic.svg',
  './tree.svg',
]
const SCOPE_PATH = new URL(self.registration.scope).pathname
// The app page has several URLs: the folder, index.html, and both with any query string.
// They all share one cached copy under PAGE, so each of them works offline and a visit to any of them updates the copy
// after a deploy.
// Only a navigation to the app page updates that copy.
// Opening another file of the app in a tab must not replace it.
const isAppPage = (url) => url.pathname === SCOPE_PATH || url.pathname === `${SCOPE_PATH}index.html`
const cache = caches.open(CACHE)
// GitHub Pages sends max-age=600, so the browser's HTTP cache could answer with a copy up to 10 minutes old, also right
// after a deploy.
// Every fetch of the app's files checks with the server instead, which usually costs a short 304.
const REVALIDATE = { cache: 'no-cache' }

self.addEventListener('install', (e) => {
  e.waitUntil(
    cache.then((c) => c.addAll(ASSETS.map((url) => new Request(url, REVALIDATE)))).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) {
    return
  }
  if (url.pathname.startsWith(`${SCOPE_PATH}audio/`)) {
    return
  }
  // The page, its style sheet and its modules have to come from the same deploy.
  // A cached module that is older than the page would not match it.
  // So every file comes from the network, and from the cache only when that fails.
  if (req.mode !== 'navigate') {
    e.respondWith(networkFirst(e, req))
  } else if (isAppPage(url)) {
    e.respondWith(networkFirst(e, PAGE))
  }
})

async function networkFirst(e, key) {
  try {
    const res = await fetch(e.request, REVALIDATE)
    if (res.ok) {
      // A body can only be cloned before the page reads it, so this must not wait for the cache to open.
      const copy = res.clone()
      e.waitUntil(cache.then((c) => c.put(key, copy)))
      return res
    }
    // A server error, for example during a deploy, shows the copy that worked last time
    return (await (await cache).match(key)) ?? res
  } catch {
    return (await (await cache).match(key)) ?? Response.error()
  }
}
