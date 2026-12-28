import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { L, MOVES } from '../src/app/cube.ts'
import { solve } from '../src/app/solver.ts'
import { MOVE_TEXTS, STEP_TEXTS, problemText, shotText } from '../src/app/texts.ts'
import { scrambled } from '../test-data/cubes.ts'

describe('texts', () => {
  it('there are words for every move and every step', () => {
    const texts: Record<string, string> = MOVE_TEXTS
    for (const move of Object.keys(MOVES).filter((m) => !m.endsWith('2') || m === 'x2')) {
      assert.ok(texts[move], move)
    }
    for (let i = 0; i < 100; i++) {
      for (const { text } of solve(scrambled(i)).steps) {
        assert.ok(STEP_TEXTS[text], text)
      }
    }
  })

  it('the mouse names the side to show and the color of its middle', () => {
    assert.equal(shotText(L, 'b'), 'Noch einmal nach links. Zeige mir die blaue Mitte.')
  })

  it('the mouse says whether a color has too many or too few squares', () => {
    assert.match(problemText({ kind: 'count', color: 'r', count: 10 }), /^Zu viele Felder sind rot\./)
    assert.match(problemText({ kind: 'count', color: 'g', count: 8 }), /^Zu wenige Felder sind grün\./)
  })

  it('the mouse only talks about a blinking piece when it is clear which one is twisted', () => {
    assert.match(problemText({ kind: 'twist', stickers: [7, 19] }), /^Fast! Der blinkende Stein ist verdreht\./)
    assert.doesNotMatch(problemText({ kind: 'twist', stickers: [] }), /blink/)
  })
})
