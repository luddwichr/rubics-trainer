import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const SCOPE = 'https://example.org/app/'
const FILE = new URL('../src/sw.ts', import.meta.url)
const source = stripTypeScriptTypes(await readFile(FILE, 'utf8'))

interface Browser {
  /** Only the methods that the test needs */
  caches: Partial<Record<'open' | 'keys' | 'delete', (name: string) => Promise<unknown>>>
  fetch?: (request: Request) => Promise<Response>
  skipWaiting?: () => Promise<unknown>
}
type Extendable = (event: { waitUntil: (promise: Promise<unknown>) => void }) => void
interface Listeners {
  install: Extendable
  activate: Extendable
  message: Extendable
  fetch: (event: {
    request: Pick<Request, 'url' | 'method' | 'mode'>
    respondWith: (response: Promise<Response>) => void
  }) => void
}

/** Runs the service worker, and returns its listeners. */
function startWorker({ caches, fetch, skipWaiting }: Browser) {
  const listeners = {} as Listeners
  const worker = {
    self: {
      registration: { scope: SCOPE },
      clients: { claim: async () => {} },
      skipWaiting,
      addEventListener: (type: string, listener: unknown) => Object.assign(listeners, { [type]: listener }),
    },
    location: new URL(SCOPE),
    caches,
    fetch,
    URL,
    VERSION: 'new',
    FILES: ['app.css', 'mouse.svg'],
    PAGE_INTEGRITY: 'sha256-page',
    Request: class extends Request {
      constructor(file: string, options?: RequestInit) {
        super(new URL(file, SCOPE), options)
      }
    },
    Response,
  }
  // With its name, the file shows up in the coverage.
  runInNewContext(source, worker, { filename: FILE.href })
  return listeners
}

/** Tells the worker about an event, and waits until it has done its work. */
async function finish(listener: Extendable) {
  let done: Promise<unknown> | undefined
  listener({ waitUntil: (promise) => (done = promise) })
  await done
}

/**
 * Asks the worker for a file, like the page does.
 * The answer is undefined when the worker leaves the request to the browser.
 */
function request(
  listeners: Listeners,
  file: string,
  options: Partial<Pick<Request, 'method' | 'mode'>> = {},
): Promise<Response> | undefined {
  let answer: Promise<Response> | undefined
  listeners.fetch({
    request: { url: new URL(file, SCOPE).href, method: 'GET', mode: 'no-cors', ...options },
    respondWith: (response) => (answer = response),
  })
  return answer
}

const noNetwork = async () => Promise.reject(new Error('offline'))

test('stores the page and all files, and asks the server for each one instead of the cache of the browser', async () => {
  const stored: Request[] = []
  const cache = { addAll: async (requests: Request[]) => stored.push(...requests) }
  await finish(startWorker({ caches: { open: async () => cache } }).install)
  assert.deepEqual(
    stored.map(({ url }) => url.replace(SCOPE, '')),
    ['', 'app.css', 'mouse.svg'],
  )
  assert.ok(stored.every((file) => file.cache === 'no-cache'))
  // The browser refuses a page of another version.
  assert.equal(stored[0]!.integrity, 'sha256-page')
})

test('only takes over from the old version when the page asks for it', async () => {
  let skipped = false
  const skipWaiting = async () => (skipped = true)
  const cache = { addAll: async () => {} }
  const listeners = startWorker({ caches: { open: async () => cache }, skipWaiting })
  await finish(listeners.install)
  assert.equal(skipped, false)
  await finish(listeners.message)
  assert.equal(skipped, true)
})

test('answers from the cache of its version without asking the server', async () => {
  const caches = { open: async (name: string) => ({ match: async () => new Response(name) }) }
  const answer = request(startWorker({ caches, fetch: noNetwork }), 'app.css')
  assert.equal(await (await answer)!.text(), 'wuerfelmaus-new')
})

test('opens the stored app, whatever address of its page the user kept', async () => {
  const cache = { match: async (key: string) => (key === './' ? new Response('app') : undefined) }
  const listeners = startWorker({ caches: { open: async () => cache }, fetch: noNetwork })
  for (const address of ['', 'index.html', '?from=home', 'index.html?from=home']) {
    const answer = request(listeners, address, { mode: 'navigate' })
    assert.equal(await (await answer)!.text(), 'app', address)
  }
})

test('asks the server for a file that is not stored', async () => {
  const cache = { match: async () => undefined }
  const fetch = async ({ url }: Request) => new Response(`from ${url}`)
  const answer = request(startWorker({ caches: { open: async () => cache }, fetch }), 'other.js')
  assert.equal(await (await answer)!.text(), `from ${SCOPE}other.js`)
})

test('asks the server when the cache does not work', async () => {
  const broken = async () => Promise.reject(new Error('storage'))
  const fetch = async () => new Response('from the server')
  for (const caches of [{ open: broken }, { open: async () => ({ match: broken }) }]) {
    assert.equal(await (await request(startWorker({ caches, fetch }), 'app.css'))!.text(), 'from the server')
  }
})

test('leaves recordings, other sites, other pages and what is not a download to the browser', () => {
  const listeners = startWorker({ caches: { open: async () => ({}) } })
  assert.equal(request(listeners, 'audio/hello.mp3'), undefined)
  assert.equal(request(listeners, 'https://example.com/app.css'), undefined)
  assert.equal(request(listeners, 'icon.svg', { mode: 'navigate' }), undefined)
  assert.equal(request(listeners, 'app.css', { method: 'POST' }), undefined)
})

test('deletes old copies of the app, but neither the recordings nor the caches of others', async () => {
  const names = new Set(['wuerfelmaus-v1', 'wuerfelmaus-old', 'wuerfelmaus-new', 'wuerfelmaus-audio', 'other-app'])
  const caches = {
    open: async () => ({}),
    keys: async () => [...names],
    delete: async (name: string) => names.delete(name),
  }
  await finish(startWorker({ caches }).activate)
  assert.deepEqual([...names], ['wuerfelmaus-new', 'wuerfelmaus-audio', 'other-app'])
})
