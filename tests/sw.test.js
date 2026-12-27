import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const SCOPE = 'https://example.org/app/'
const FILE = new URL('../dist/sw.js', import.meta.url)
const source = await readFile(FILE, 'utf8')

/** Runs the service worker, and returns its listeners. */
function startWorker({ caches, fetch }) {
  const listeners = {}
  const worker = {
    self: {
      registration: { scope: SCOPE },
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
      addEventListener: (type, listener) => (listeners[type] = listener),
    },
    location: new URL(SCOPE),
    caches,
    fetch,
    URL,
    Request: class extends Request {
      constructor(file, options) {
        super(new URL(file, SCOPE), options)
      }
    },
    Response,
  }
  // With its name, the file shows up in the coverage.
  runInNewContext(source, worker, { filename: FILE.href })
  return listeners
}

/**
 * Asks the worker for a file, like the page does.
 * The answer is undefined when the worker leaves the request to the browser.
 */
function request(listeners, file, options = {}) {
  const work = []
  let answer
  const key = { url: new URL(file, SCOPE).href, method: 'GET', mode: 'no-cors', ...options }
  listeners.fetch({
    request: key,
    respondWith: (response) => (answer = response),
    waitUntil: (promise) => work.push(promise),
  })
  return { key, work, answer }
}

test('stores the app on the first visit, and asks the server for each file instead of the cache of the browser', async () => {
  const stored = []
  const cache = { addAll: async (requests) => stored.push(...requests) }
  let done
  startWorker({ caches: { open: async () => cache } }).install({ waitUntil: (promise) => (done = promise) })
  await done
  const files = stored.map(({ url }) => url.replace(SCOPE, ''))
  assert.ok(['', 'app.css', 'js/main.js'].every((file) => files.includes(file)))
  assert.ok(stored.every((file) => file.cache === 'no-cache'))
})

test('stores a new copy of a file even when the cache opens after the page has read it', async () => {
  const stored = new Map()
  const { promise: cache, resolve: openCache } = Promise.withResolvers()
  const listeners = startWorker({ caches: { open: () => cache }, fetch: async () => new Response('new') })
  const { key, work, answer } = request(listeners, 'app.css')

  assert.equal(await (await answer).text(), 'new')
  openCache({ put: async (file, response) => stored.set(file, await response.text()) })
  await Promise.all(work)

  assert.equal(stored.get(key), 'new')
})

test('answers a server error with the stored copy, and keeps that copy', async () => {
  const puts = []
  const cache = { match: async () => new Response('stored'), put: async (file) => puts.push(file) }
  const fetch = async () => new Response('broken', { status: 503 })
  const { work, answer } = request(startWorker({ caches: { open: async () => cache }, fetch }), 'app.css')

  assert.equal(await (await answer).text(), 'stored')
  await Promise.all(work)
  assert.deepEqual(puts, [])
})

test('opens the stored app without a network, whatever address of its page the user kept', async () => {
  const cache = { match: async (key) => (key === './' ? new Response('app') : undefined) }
  const fetch = async () => Promise.reject(new Error('offline'))
  const listeners = startWorker({ caches: { open: async () => cache }, fetch })
  for (const address of ['', 'index.html', '?from=home', 'index.html?from=home']) {
    const { answer } = request(listeners, address, { mode: 'navigate' })
    assert.equal(await (await answer).text(), 'app', address)
  }
})

test('reports a network error for a file that was never stored', async () => {
  const cache = { match: async () => undefined }
  const fetch = async () => Promise.reject(new Error('offline'))
  const { answer } = request(startWorker({ caches: { open: async () => cache }, fetch }), 'new.js')
  assert.equal((await answer).type, 'error')
})

test('leaves recordings, other sites, other pages and what is not a download to the browser', () => {
  const listeners = startWorker({ caches: { open: async () => ({}) } })
  assert.equal(request(listeners, 'audio/hello.mp3').answer, undefined)
  assert.equal(request(listeners, 'https://example.com/app.css').answer, undefined)
  assert.equal(request(listeners, 'icon.svg', { mode: 'navigate' }).answer, undefined)
  assert.equal(request(listeners, 'app.css', { method: 'POST' }).answer, undefined)
})

test('deletes old copies of the app, but neither the recordings nor the caches of others', async () => {
  const names = new Set(['wuerfelmaus-v0', 'wuerfelmaus-v1', 'wuerfelmaus-audio', 'other-app'])
  const caches = { open: async () => ({}), keys: async () => [...names], delete: async (name) => names.delete(name) }
  let done
  startWorker({ caches }).activate({ waitUntil: (promise) => (done = promise) })
  await done
  assert.deepEqual([...names], ['wuerfelmaus-v1', 'wuerfelmaus-audio', 'other-app'])
})
