// The build adds VERSION, FILES and PAGE_INTEGRITY at the top, see vite.config.ts.
declare const VERSION: string
/** Every file of the app except the page and the recordings */
declare const FILES: string[]
declare const PAGE_INTEGRITY: string

const PREFIX = 'wuerfelmaus-'
// Each version has its own cache and answers only from it, so files of two versions never mix.
const CACHE = `${PREFIX}${VERSION}`
const PAGE = './'
// app/speech.ts keeps the recordings in here
const AUDIO_CACHE = `${PREFIX}audio`
// TypeScript only knows that this is some kind of worker.
const worker = self as unknown as ServiceWorkerGlobalScope
const SCOPE_PATH = new URL(worker.registration.scope).pathname
// The app page has several URLs: the folder, index.html, and both with any query string.
// They all share the copy under PAGE.
const isAppPage = (url: URL) => url.pathname === SCOPE_PATH || url.pathname === `${SCOPE_PATH}index.html`
const cache = caches.open(CACHE)

// A new version waits until the user starts it or the app is fully closed.
// So an open app keeps the files it started with.
worker.addEventListener('install', (e) => {
  // GitHub Pages sends max-age=600, so the HTTP cache of the browser could still have files of the last version.
  const files = FILES.map((file) => new Request(file, { cache: 'no-cache' }))
  // Right after a deploy, the server may still send the page of the last version, whose files are gone.
  // Then the installation fails, and the browser tries again with the next search for a new version.
  const page = new Request(PAGE, { cache: 'no-cache', integrity: PAGE_INTEGRITY })
  e.waitUntil(cache.then((c) => c.addAll([page, ...files])))
})

// The only message comes from startUpdate in app/update.ts.
worker.addEventListener('message', (e) => e.waitUntil(worker.skipWaiting()))

worker.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => worker.clients.claim()),
  )
})

worker.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith(`${SCOPE_PATH}audio/`)) {
    return
  }
  if (req.mode !== 'navigate') {
    e.respondWith(cacheFirst(req, req))
  } else if (isAppPage(url)) {
    e.respondWith(cacheFirst(req, PAGE))
  }
})

async function cacheFirst(req: Request, key: RequestInfo): Promise<Response> {
  const stored = await cache.then((c) => c.match(key)).catch(() => undefined)
  return stored ?? fetch(req)
}
