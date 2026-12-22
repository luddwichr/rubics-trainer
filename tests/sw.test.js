import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const SCOPE = 'https://example.org/app/'
const source = await readFile(new URL('../dist/sw.js', import.meta.url), 'utf8')

/** Runs the service worker with a cache that is still opening, and returns its fetch handler. */
function startWorker({ cache, fetch }) {
  const listeners = {}
  runInNewContext(source, {
    self: {
      registration: { scope: SCOPE },
      addEventListener: (type, listener) => (listeners[type] = listener),
    },
    location: new URL(SCOPE),
    caches: { open: () => cache },
    fetch,
    URL,
    Response,
  })
  return listeners.fetch
}

test('stores a new copy of a file even when the cache opens after the page has read it', async () => {
  const stored = new Map()
  const { promise: cache, resolve: openCache } = Promise.withResolvers()
  const onFetch = startWorker({ cache, fetch: async () => new Response('new') })
  const request = { url: `${SCOPE}app.css`, method: 'GET', mode: 'no-cors' }
  const background = []
  let answer
  onFetch({
    request,
    respondWith: (response) => (answer = response),
    waitUntil: (work) => background.push(work),
  })

  assert.equal(await (await answer).text(), 'new')
  openCache({ put: async (key, response) => stored.set(key, await response.text()) })
  await Promise.all(background)

  assert.equal(stored.get(request), 'new')
})
