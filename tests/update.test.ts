import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { setImmediate } from 'node:timers/promises'

/** What the tests use of src/app/update.ts. Its own types need those of the page. */
interface Updates {
  watchForUpdates: () => Promise<void>
  whenUpdateReady: (listener: () => void) => () => void
  findUpdate: () => Promise<string>
  startUpdate: () => void
}

class FakeWorker extends EventTarget {
  state = 'installing'
  messages: unknown[] = []
  postMessage = (message: unknown) => void this.messages.push(message)

  change(state: string) {
    this.state = state
    this.dispatchEvent(new Event('statechange'))
  }
}

class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null
  waiting: FakeWorker | null = null
  active: FakeWorker | null = new FakeWorker()
  searches = 0
  /** What the server answers to a search */
  answer = async () => {}

  update() {
    this.searches++
    return this.answer()
  }

  /** The browser has found a new version, and loads its files. */
  load() {
    this.installing = new FakeWorker()
    this.dispatchEvent(new Event('updatefound'))
  }

  finishLoading(isStored = true) {
    const worker = this.installing!
    this.installing = null
    this.waiting = isStored ? worker : this.waiting
    worker.change(isStored ? 'installed' : 'redundant')
  }
}

let registration: FakeRegistration
let serviceWorker: EventTarget & { controller: FakeWorker | null; register: () => Promise<FakeRegistration> }
let page: EventTarget & { visibilityState: string }
let reloads: number
let offers: number
let updates: Updates
let loaded = 0

beforeEach(async () => {
  registration = new FakeRegistration()
  serviceWorker = Object.assign(new EventTarget(), {
    controller: registration.active,
    register: async () => registration,
  })
  page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  reloads = 0
  offers = 0
  for (const [name, value] of Object.entries({
    navigator: { serviceWorker },
    document: page,
    location: { reload: () => reloads++ },
  })) {
    Object.defineProperty(globalThis, name, { value, configurable: true })
  }
  // With another address, Node loads the module anew, so no test sees the state of the one before.
  const address = new URL(`../src/app/update.ts?${loaded++}`, import.meta.url).href
  updates = (await import(address)) as Updates
})

const offer = () => void offers++

test('offers a version that waits since an earlier visit', async () => {
  registration.waiting = new FakeWorker()
  updates.whenUpdateReady(offer)
  assert.equal(offers, 0)
  await updates.watchForUpdates()
  assert.equal(offers, 1)
})

test('offers a version that already loads when the app starts, as soon as it is stored', async () => {
  registration.load()
  updates.whenUpdateReady(offer)
  const watching = updates.watchForUpdates()
  await setImmediate()
  assert.equal(offers, 0)
  registration.finishLoading()
  await watching
  assert.equal(offers, 1)
})

test('offers a version that the browser finds later, also to a view that opens after that', async () => {
  updates.whenUpdateReady(offer)
  await updates.watchForUpdates()
  registration.load()
  await setImmediate()
  assert.equal(offers, 0)
  registration.finishLoading()
  await setImmediate()
  assert.equal(offers, 1)
  updates.whenUpdateReady(offer)
  assert.equal(offers, 2)
})

test('offers nothing to a view that has closed', async () => {
  updates.whenUpdateReady(offer)()
  registration.waiting = new FakeWorker()
  await updates.watchForUpdates()
  assert.equal(offers, 0)
})

test('offers nothing on the first visit, when there is no older version', async () => {
  registration.active = null
  registration.load()
  updates.whenUpdateReady(offer)
  const watching = updates.watchForUpdates()
  await setImmediate()
  registration.finishLoading()
  await watching
  assert.equal(offers, 0)
})

test('offers nothing when the files of the new version could not be stored', async () => {
  updates.whenUpdateReady(offer)
  await updates.watchForUpdates()
  registration.load()
  registration.finishLoading(false)
  await setImmediate()
  assert.equal(offers, 0)
})

test('searches when the user comes back, but not when the user leaves, and also survives being offline', async () => {
  await updates.watchForUpdates()
  registration.answer = async () => Promise.reject(new Error('offline'))
  page.visibilityState = 'hidden'
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(registration.searches, 0)
  page.visibilityState = 'visible'
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(registration.searches, 1)
  await setImmediate()
})

test('a search waits until the new version is stored', async () => {
  await updates.watchForUpdates()
  registration.answer = async () => registration.load()
  const search = updates.findUpdate()
  await setImmediate()
  registration.finishLoading()
  assert.equal(await search, 'ready')
})

test('a search tells when there is nothing new', async () => {
  await updates.watchForUpdates()
  assert.equal(await updates.findUpdate(), 'current')
})

test('a search fails when the files of the new version could not be stored', async () => {
  await updates.watchForUpdates()
  registration.answer = async () => registration.load()
  const search = updates.findUpdate()
  await setImmediate()
  registration.finishLoading(false)
  assert.equal(await search, 'failed')
})

test('a search without a network fails, unless a new version is already stored', async () => {
  await updates.watchForUpdates()
  registration.answer = async () => Promise.reject(new Error('offline'))
  assert.equal(await updates.findUpdate(), 'failed')
  registration.waiting = new FakeWorker()
  assert.equal(await updates.findUpdate(), 'ready')
})

test('a search is impossible in a browser that refuses the service worker', async () => {
  serviceWorker.register = async () => Promise.reject(new Error('refused'))
  await updates.watchForUpdates()
  assert.equal(await updates.findUpdate(), 'impossible')
})

test('starts the new version, and loads the page again once it has taken over', async () => {
  const waiting = new FakeWorker()
  registration.waiting = waiting
  await updates.watchForUpdates()
  updates.startUpdate()
  assert.equal(waiting.messages.length, 1)
  assert.equal(reloads, 0)
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  assert.equal(reloads, 1)
})

test('loads the page again when another tab has already started the new version', async () => {
  await updates.watchForUpdates()
  updates.startUpdate()
  assert.equal(reloads, 1)
})

test('offers the new version when another tab starts it while this page runs the old one', async () => {
  updates.whenUpdateReady(offer)
  await updates.watchForUpdates()
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  assert.equal(offers, 1)
  assert.equal(await updates.findUpdate(), 'ready')
})

test('offers nothing when the first version takes over the page of the first visit', async () => {
  serviceWorker.controller = null
  updates.whenUpdateReady(offer)
  await updates.watchForUpdates()
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  assert.equal(offers, 0)
  assert.equal(await updates.findUpdate(), 'current')
})
