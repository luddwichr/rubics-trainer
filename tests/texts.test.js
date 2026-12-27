import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MOVES } from '../dist/js/cube.js'
import { solve } from '../dist/js/solver.js'
import { MOVE_TEXTS, STEP_TEXTS, problemText } from '../dist/js/texts.js'
import { scrambled } from '../test-data/cubes.ts'

describe('texts', () => {
  it('there are words for every move and every step', () => {
    for (const move of Object.keys(MOVES).filter((m) => !m.endsWith('2') || m === 'x2')) {
      assert.ok(MOVE_TEXTS[move], move)
    }
    for (let i = 0; i < 100; i++) {
      for (const { text } of solve(scrambled(i)).steps) {
        assert.ok(STEP_TEXTS[text], text)
      }
    }
  })

  it('the mouse says whether a color has too many or too few squares', () => {
    assert.match(problemText({ kind: 'count', color: 'r', count: 10 }), /^Zu viele Felder sind rot\./)
    assert.match(problemText({ kind: 'count', color: 'g', count: 8 }), /^Zu wenige Felder sind grün\./)
  })
})
