import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { ALL_CENTERS, CENTERS } from '../src/app/cube.ts'
import { blankDraft, paintSticker } from '../src/app/draft.ts'
import type { SavedCube } from '../src/app/store.ts'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const refuse = () => {
  throw new DOMException('Not allowed', 'SecurityError')
}

/** Stands in for the storage of a browser. */
function useStorage(storage: { value: Storage } | { get: () => never }) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...storage })
}

const CUBE: SavedCube = { state: ['y'] }
const DRAFT = paintSticker(blankDraft(CENTERS), 0, 'r')

let visits = 0
/** Opens the app again, which only knows what the browser has stored. */
const visit = () => import(`../src/app/store.ts?visit=${++visits}`) as Promise<typeof import('../src/app/store.ts')>

describe('store', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  let storage: Storage

  beforeEach(() => {
    const items = new Map<string, string>()
    storage = { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) }
    useStorage({ value: storage })
  })

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'localStorage')
    if (original) {
      Object.defineProperty(globalThis, 'localStorage', original)
    }
  })

  it('starts with reading aloud, without stars and without a place', async () => {
    const store = await visit()
    assert.equal(store.readsAloud(), true)
    assert.deepEqual(store.starsWon(), [])
    assert.deepEqual(store.smilesWon(), [])
    assert.deepEqual(store.placeIn(1), {})
    assert.equal(store.load('mine'), undefined)
  })

  it('remembers everything until the next visit', async () => {
    const first = await visit()
    first.setReadsAloud(false)
    first.winStar(1)
    first.save('mine', CUBE)
    const next = await visit()
    assert.equal(next.readsAloud(), false)
    assert.deepEqual(next.starsWon(), [1])
    assert.deepEqual(next.load('mine'), CUBE)
  })

  it('knows the most common middles until others are chosen', async () => {
    const first = await visit()
    assert.deepEqual(first.myCenters(), CENTERS)
    first.save('centers', ALL_CENTERS[1]!)
    assert.deepEqual((await visit()).myCenters(), ALL_CENTERS[1])
  })

  it('forgets a cube that was shown for other middles, but not when the same ones are chosen', async () => {
    const store = await visit()
    store.save('draft', DRAFT)
    store.chooseCenters([...CENTERS])
    assert.deepEqual((await visit()).load('draft'), DRAFT)
    store.chooseCenters(ALL_CENTERS[1]!)
    assert.equal(store.load('draft'), undefined)
    assert.deepEqual(store.myCenters(), ALL_CENTERS[1])
  })

  it('describes everything it remembers, together with the version', async () => {
    const store = await visit()
    store.winStar(1)
    store.save('draft', DRAFT)
    const text = store.describeAll('v1')
    assert.deepEqual(JSON.parse(text), { version: 'v1', stars: [1], draft: DRAFT })
    assert.doesNotMatch(text, /\n/)
  })

  it('forgets what was deleted', async () => {
    const store = await visit()
    store.save('mine', CUBE)
    store.save('mine', null)
    assert.equal(store.load('mine'), undefined)
  })

  describe('stars and smiles', () => {
    it('count once for each station, also when it is won again', async () => {
      const store = await visit()
      for (const station of [1, 2, 1]) {
        store.winStar(station)
      }
      store.winSmile(2)
      store.winSmile(2)
      assert.deepEqual(store.starsWon(), [1, 2])
      assert.deepEqual(store.smilesWon(), [2])
    })

    it('go away together, and everything else stays', async () => {
      const store = await visit()
      store.winStar(1)
      store.winSmile(1)
      store.save('mine', CUBE)
      store.clearStars()
      assert.deepEqual(store.starsWon(), [])
      assert.deepEqual(store.smilesWon(), [])
      assert.deepEqual(store.load('mine'), CUBE)
    })
  })

  describe('the place in the lessons', () => {
    it('is a page or an exercise of one station', async () => {
      const store = await visit()
      store.keepPage(2, 3)
      assert.equal(store.placeIn(2).page, 3)
      store.keepExercise(2, CUBE)
      assert.deepEqual(store.placeIn(2).exercise, CUBE)
      assert.equal(store.placeIn(2).page, undefined)
    })

    it('only exists in the station that was opened last', async () => {
      const store = await visit()
      store.keepPage(2, 3)
      assert.deepEqual(store.placeIn(1), {})
      store.keepPage(1, 1)
      assert.deepEqual(store.placeIn(2), {})
    })

    it('can be forgotten', async () => {
      const store = await visit()
      store.keepPage(2, 3)
      store.forgetPlace()
      assert.deepEqual(store.placeIn(2), {})
    })
  })

  describe('when the browser does not help', () => {
    it('starts from the front with broken data, and remembers again after that', async () => {
      useStorage({ value: { ...storage, getItem: () => '{"stars":[1' } })
      const store = await visit()
      assert.deepEqual(store.starsWon(), [])
      store.winStar(2)
      useStorage({ value: storage })
      assert.deepEqual((await visit()).starsWon(), [2])
    })

    it('remembers for this visit what the browser refuses to store, next to what it has stored before', async () => {
      const store = await visit()
      store.winStar(1)
      useStorage({ value: { ...storage, setItem: refuse } })
      store.winStar(2)
      store.setReadsAloud(false)
      assert.deepEqual(store.starsWon(), [1, 2])
      assert.equal(store.readsAloud(), false)
      assert.deepEqual(JSON.parse(store.describeAll('v1')), { version: 'v1', stars: [1, 2], readsAloud: false })
      assert.deepEqual((await visit()).starsWon(), [1])
    })

    it('stores all of that as soon as the browser allows it again', async () => {
      const store = await visit()
      useStorage({ value: { ...storage, setItem: refuse } })
      store.winStar(1)
      useStorage({ value: storage })
      store.winStar(2)
      store.winStar(3)
      assert.deepEqual(store.starsWon(), [1, 2, 3])
      assert.deepEqual((await visit()).starsWon(), [1, 2, 3])
    })

    it('works for this visit when the browser allows no storage at all', async () => {
      useStorage({ get: refuse })
      const store = await visit()
      assert.deepEqual(store.starsWon(), [])
      store.winStar(1)
      assert.deepEqual(store.starsWon(), [1])
    })
  })
})
