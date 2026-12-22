import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MOVES, STICKERS, apply, findPiece, inverse, isSolved, scramble } from '../dist/js/cube.js'
import { Guide } from '../dist/js/guide.js'
import { FIRST_MEETING, LESSONS, exerciseFor } from '../dist/js/lessons.js'
import { STAGE_COUNT, solve, stagesDone } from '../dist/js/solver.js'
import { MOVE_TEXTS, STEP_TEXTS } from '../dist/js/texts.js'
import { CLIPS } from '../scripts/tts/spoken.ts'
import { scrambled, seededRandom } from './helpers.js'

const pages = [FIRST_MEETING, ...LESSONS].flatMap((lesson) => lesson.pages)
/** The same cube on every call, whichever tests ran before */
function exercise(stage) {
  const random = seededRandom(1)
  return exerciseFor(stage, () => scramble(25, random))
}

describe('lessons', () => {
  it('there is one lesson per stage of the solver', () => {
    assert.equal(LESSONS.length, STAGE_COUNT)
  })

  it('every glowing piece can be seen on its cube', () => {
    for (const { cube, piece, text } of pages) {
      if (piece) {
        assert.ok(findPiece(cube, piece).length, text)
      }
    }
  })

  it('a piece that glows on the sheet is on a side that the picture shows', () => {
    for (const { title, pages: lessonPages, sheetPage } of LESSONS) {
      const { cube, piece } = lessonPages[sheetPage]
      if (piece) {
        const isVisible = findPiece(cube, piece).some((i) => Math.max(...STICKERS[i].n) > 0)
        assert.ok(isVisible, title)
      }
    }
  })

  it('sentences stay short enough for first readers', () => {
    const spoken = Object.keys(CLIPS)
    const onlyRead = LESSONS.flatMap((lesson) => lesson.summary)
    for (const text of [...spoken, ...onlyRead]) {
      for (const sentence of text.split(/(?<=[.!?:])\s/)) {
        assert.ok(sentence.split(' ').length <= 13, sentence)
      }
    }
  })

  it('the headstand lesson starts with seven stages done and ends with a solved cube', () => {
    const headstand = LESSONS[7].pages
    const last = headstand.at(-1)
    assert.equal(stagesDone(headstand[0].cube), 7)
    assert.ok(isSolved(apply(last.cube, last.moves)))
  })

  it('an exercise starts right before its stage', () => {
    for (let stage = 0; stage < 8; stage++) {
      assert.equal(stagesDone(exercise(stage)), stage)
    }
  })
})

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
})

describe('Guide', () => {
  const start = () => exercise(3)

  /**
   * Follows the guide until the check holds.
   * Returns the cube after that.
   */
  function followUntil(guide, state, isThere) {
    while (!isThere()) {
      const move = guide.expected
      state = apply(state, [move])
      guide.follow(move, state)
    }
    return state
  }

  it('leads to a solved cube when the user follows it', () => {
    const state = scrambled(1)
    const guide = new Guide(state)
    assert.ok(isSolved(followUntil(guide, state, () => guide.finished)))
  })

  it('shows the way back after a wrong move in the middle of a trick', () => {
    let state = start()
    const guide = new Guide(state)
    const go = (move) => {
      state = apply(state, [move])
      guide.follow(move, state)
    }
    state = followUntil(guide, state, () => guide.step.text.startsWith('slide') && guide.hint.index === 3)
    const next = guide.expected
    go('F')
    assert.ok(guide.isLost)
    assert.equal(guide.expected, inverse('F'))
    go("F'")
    assert.ok(!guide.isLost)
    assert.equal(guide.expected, next)
  })

  it('accepts a double turn in both directions', () => {
    const mixed = exercise(1)
    const guide = new Guide(mixed)
    const state = followUntil(guide, mixed, () => guide.step.text === 'crossDown')
    assert.ok(guide.accepts("F'"))
    guide.follow("F'", apply(state, ["F'"]))
    assert.equal(guide.expected, "F'")
  })

  it('stops at the goal of an exercise', () => {
    const state = start()
    const guide = new Guide(state, 4)
    assert.equal(stagesDone(followUntil(guide, state, () => guide.finished)), 4)
  })

  /** Follows one move of the guide, then makes a wrong one. */
  function goAstray(guide, state) {
    const { expected } = guide
    guide.follow(expected, apply(state, [expected]))
    guide.follow('F', apply(state, [expected, 'F']))
  }

  it('goes on after it was stored', () => {
    const state = start()
    const guide = new Guide(state)
    goAstray(guide, state)
    assert.equal(Guide.restore(JSON.parse(JSON.stringify(guide))).expected, guide.expected)
  })

  it('a copy does not follow along', () => {
    const state = start()
    const guide = new Guide(state)
    const copy = guide.copy()
    const { hint } = guide
    goAstray(guide, state)
    assert.ok(!copy.isLost)
    assert.deepEqual(copy.hint, hint)
  })
})
