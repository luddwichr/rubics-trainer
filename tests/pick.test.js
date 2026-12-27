import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickOther } from '../dist/js/pick.js'
import { RAVEN_TEXTS } from '../dist/js/texts.js'
import { seededRandom } from '../test-data/cubes.ts'

describe('the sentences of the raven', () => {
  it('never come twice in a row', () => {
    const random = seededRandom(1)
    let last = null
    for (let i = 0; i < 200; i++) {
      const next = pickOther(RAVEN_TEXTS, last, random)
      assert.notEqual(next, last)
      last = next
    }
  })

  it('can all come, first and after any other one', () => {
    for (const last of [null, ...RAVEN_TEXTS]) {
      const others = RAVEN_TEXTS.filter((text) => text !== last)
      const picked = others.map((_, i) => pickOther(RAVEN_TEXTS, last, () => i / others.length))
      assert.deepEqual(picked, others)
    }
  })
})
