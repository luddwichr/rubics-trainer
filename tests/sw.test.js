import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const SCOPE = 'https://example.org/app/'
const source = await readFile(new URL('../dist/sw.js', import.meta.url), 'utf8')

/** Runs the service worker, and returns its listeners. */
function startWorker({ caches, fetch }) {
  const listeners = {}
  runInNewContext(source, {
    self: {
      registration: { scope: SCOPE },
      clients: { claim: async () => {} },
      addEventListener: (type, listener) => (listeners[type] = listener),
    },
    location: new URL(SCOPE),
    caches,
    fetch,
    URL,
    Response,
  })
  return listeners
}

/** Asks the worker for a file, like the page does. */
function request(listeners, file) {
  const work = []
  let answer
  const key = { url: `${SCOPE}${file}`, method: 'GET', mode: 'no-cors' }
  listeners.fetch({
    request: key,
    respondWith: (response) => (answer = response),
    waitUntil: (promise) => work.push(promise),
  })
  return { key, work, answer }
}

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

test('deletes old copies of the app, but neither the recordings nor the caches of others', async () => {
  const names = new Set(['wuerfelmaus-v0', 'wuerfelmaus-v1', 'wuerfelmaus-audio', 'other-app'])
  const caches = { open: async () => ({}), keys: async () => [...names], delete: async (name) => names.delete(name) }
  let done
  startWorker({ caches }).activate({ waitUntil: (promise) => (done = promise) })
  await done
  assert.deepEqual([...names], ['wuerfelmaus-v1', 'wuerfelmaus-audio', 'other-app'])
})
