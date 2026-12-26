import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CORNERS,
  D,
  EDGES,
  F,
  MOVES,
  SOLVED,
  STICKERS,
  apply,
  center,
  colorsOf,
  findPiece,
  homeColor,
  inverse,
  inverseAll,
  isSolved,
  sameColors,
  scramble,
  slotDone,
} from '../dist/js/cube.js'
import { Guide } from '../dist/js/guide.js'
import { FIRST_MEETING, LESSONS, SHORTCUT, exerciseFor, helpPage, trickPages } from '../dist/js/lessons.js'
import { STAGE_COUNT, TRICKS, solve, stagesDone } from '../dist/js/solver.js'
import { MOVE_TEXTS, STEP_TEXTS } from '../dist/js/texts.js'
import { CLIPS } from '../scripts/tts/spoken.ts'
import { scrambled, seededRandom } from './helpers.js'

const pages = [FIRST_MEETING, ...LESSONS, SHORTCUT].flatMap((lesson) => lesson.pages)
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

  it('the sheet has an example for every lesson: one per trick, or one of its own', () => {
    assert.deepEqual(
      LESSONS.map((lesson) =>
        lesson.example
          ? 'own'
          : trickPages(lesson)
              .map(({ trick }) => trick)
              .join(),
      ),
      ['own', 'own', 'lift', 'changeRight,changeLeft', 'door', 'carousel', 'swap', 'lift'],
    )
  })

  it('the example for the flower brings the glowing leaf to the top', () => {
    const { cube, piece, moves } = LESSONS[0].example
    const after = apply(cube, moves)
    const [top] = findPiece(after, piece)
    assert.ok(top < 9 && after[top] === 'w')
  })

  it('the example for the white cross brings the glowing leaf home', () => {
    const { cube, piece, moves } = LESSONS[1].example
    const after = apply(cube, moves)
    assert.ok(slotDone(after, findPiece(after, piece)))
  })

  it('every help on the sheet has an example with moves', () => {
    for (const lesson of LESSONS.filter(({ help }) => help)) {
      assert.ok(helpPage(lesson).moves.length, lesson.title)
    }
  })

  it('sentences stay short enough for first readers', () => {
    const spoken = Object.keys(CLIPS)
    const onlyRead = [...LESSONS, SHORTCUT].flatMap(({ summary, help = [] }) => [summary, help].flat())
    for (const text of [...spoken, ...onlyRead]) {
      for (const sentence of text.split(/(?<=[.!?:])\s/)) {
        assert.ok(sentence.split(' ').length <= 13, sentence)
      }
    }
  })

  it('the page about the plan shows two finished floors below a grey roof', () => {
    const { cube } = FIRST_MEETING.pages.find(({ text }) => text.includes('von unten nach oben'))
    for (const slot of [...EDGES, ...CORNERS]) {
      const home = colorsOf(SOLVED, slot)
      assert.deepEqual(colorsOf(cube, slot), home.includes('y') ? slot.map(() => 'x') : home)
    }
  })

  it('the headstand lesson starts with seven stages done and ends with a solved cube', () => {
    const headstand = LESSONS[7].pages
    const last = headstand.at(-1)
    assert.equal(stagesDone(headstand[0].cube), 7)
    assert.ok(isSolved(apply(last.cube, last.moves)))
  })

  it('the turns about the flower bring the glowing leaf to the top', () => {
    for (const { cube, piece, moves, text } of LESSONS[0].pages.filter((page) => page.moves)) {
      const [top] = findPiece(apply(cube, moves), piece)
      assert.ok(top < 9 && apply(cube, moves)[top] === 'w', text)
    }
  })

  it('the page about the goal of the cross shows the glowing leaf below its middle', () => {
    const { cube, piece } = LESSONS[1].pages[1]
    assert.deepEqual(findPiece(cube, piece), EDGES[5])
    assert.ok(slotDone(cube, EDGES[5]))
  })

  it('the page about the next side of the cross needs a turn of the top to bring the glowing leaf home', () => {
    const { cube, piece, moves } = LESSONS[1].pages.at(-1)
    const isHome = (state) => slotDone(state, findPiece(state, piece))
    assert.ok(isHome(apply(cube, moves)))
    assert.ok(
      !isHome(
        apply(
          cube,
          moves.filter((move) => move !== 'U'),
        ),
      ),
    )
  })

  it('the page about swapped colors shows the corner above its place, each color on the side of the other', () => {
    const { cube, piece } = LESSONS[2].pages[3]
    const [top, right, front] = CORNERS[0]
    assert.deepEqual(findPiece(cube, piece), CORNERS[0])
    assert.equal(cube[top], 'w')
    assert.equal(cube[right], homeColor(cube, front))
    assert.equal(cube[front], homeColor(cube, right))
  })

  it('the lift and the change bring the glowing piece home', () => {
    for (const { pages: lessonPages } of [LESSONS[2], LESSONS[3]]) {
      // The last page is about a piece that has to come out first.
      for (const { cube, piece, moves, text } of lessonPages.slice(0, -1).filter((page) => page.trick)) {
        const state = apply(cube, moves)
        assert.ok(slotDone(state, findPiece(state, piece)), text)
      }
    }
  })

  it('the page about the lift on the left brings the glowing corner home at the front left', () => {
    const { cube, piece, moves } = LESSONS[3].pages[1]
    const after = apply(cube, moves)
    assert.deepEqual(findPiece(after, piece), CORNERS[5])
    assert.ok(slotDone(after, CORNERS[5]))
  })

  it('the pages about the change start with green in front', () => {
    for (const { cube, text } of LESSONS[3].pages) {
      assert.equal(center(cube, F), 'g', text)
    }
  })

  it('the pages about the shortcut start with white or yellow in front and turn it to the bottom', () => {
    const tricks = SHORTCUT.pages.filter(({ trick }) => trick)
    assert.equal(tricks.length, 2)
    for (const { cube, piece, moves, text } of tricks) {
      const down = center(cube, D)
      const sticker = findPiece(cube, piece).find((i) => cube[i] === down)
      assert.equal(STICKERS[sticker].face, F, text)
      assert.equal(apply(cube, moves)[CORNERS[4][0]], down, text)
    }
  })

  it('the page about a stuck edge shows it at the front right, and on top after the trick', () => {
    const { cube, piece, moves } = LESSONS[3].pages.at(-1)
    assert.deepEqual(findPiece(cube, piece), EDGES[8])
    assert.ok(EDGES.slice(0, 4).includes(findPiece(apply(cube, moves), piece)))
  })

  const [CROSS, CAROUSEL, SWAP] = [4, 5, 6].map((index) => LESSONS[index].pages.at(-1))
  const yellowOnTop = (state) => [1, 3, 4, 5, 7].filter((i) => state[i] === 'y')
  const doneTopEdges = (state) => EDGES.slice(0, 4).map((slot) => slotDone(state, slot))
  const isAtHome = (state, slot) => {
    const sides = slot.map((i) => homeColor(state, i))
    return sameColors(colorsOf(state, slot), sides)
  }
  const cornersAtHome = (state) => CORNERS.slice(0, 4).filter((slot) => isAtHome(state, slot)).length

  it('the page about the yellow dot shows only the dot, and a hook after the trick', () => {
    assert.deepEqual(yellowOnTop(CROSS.cube), [4])
    assert.equal(yellowOnTop(apply(CROSS.cube, CROSS.moves)).length, 3)
  })

  it('the page about turning on shows fewer than two fitting edges, and two after the turn', () => {
    const { cube, moves } = LESSONS[5].pages[1]
    assert.ok(doneTopEdges(cube).filter(Boolean).length < 2)
    assert.equal(doneTopEdges(apply(cube, moves)).filter(Boolean).length, 2)
  })

  it('the page about two opposite edges shows them, and two neighbors after the trick', () => {
    const [right, front, left, back] = doneTopEdges(CAROUSEL.cube)
    assert.deepEqual([right, front], [left, back])
    assert.notEqual(right, front)
    const after = doneTopEdges(apply(CAROUSEL.cube, CAROUSEL.moves))
    assert.equal(after.filter(Boolean).length, 2)
    assert.notEqual(after[0], after[2])
  })

  it('the page about no fitting corner shows none, and one after the trick', () => {
    assert.equal(cornersAtHome(SWAP.cube), 0)
    assert.equal(cornersAtHome(apply(SWAP.cube, SWAP.moves)), 1)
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
  const storeAndRestore = (guide, state) => Guide.restore(JSON.parse(JSON.stringify(guide)), state)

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
    state = followUntil(guide, state, () => guide.step.text.startsWith('ride') && guide.hint.index === 3)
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

  it('brings the leaf up after making room, also when it was stored in between', () => {
    const mixed = scrambled(0)
    const guide = new Guide(mixed)
    const state = followUntil(guide, mixed, () => guide.step.text === 'petalRoom')
    const restored = storeAndRestore(guide, state)
    const { planNumber } = restored
    followUntil(restored, state, () => restored.step.text !== 'petalRoom')
    assert.equal(restored.planNumber, planNumber)
    assert.equal(restored.step.text, 'petalMiddle')
  })

  const rides = (count) => Array(count).fill(TRICKS.lift).flat()
  const cornerAfter = (count) => apply(SOLVED, inverseAll(rides(count)))
  /** Makes all moves, each of which the guide has to accept. */
  function followAll(guide, state, moves) {
    for (const move of moves) {
      assert.ok(guide.accepts(move), move)
      state = apply(state, [move])
      guide.follow(move, state)
    }
    return state
  }

  it('goes along when the user rides the lift backwards instead of five times', () => {
    const mixed = cornerAfter(5)
    const guide = new Guide(mixed)
    assert.equal(guide.step.text, 'cornerLift')
    const { planNumber } = guide
    const state = followAll(guide, mixed, TRICKS.liftBack)
    assert.ok(stagesDone(state) > 2)
    assert.equal(guide.planNumber, planNumber + 1)
  })

  it('goes along when the user rides backwards twice in the headstand, and goes on with the next corner', () => {
    const twists = [...rides(4), 'D', ...rides(2), "D'"]
    const mixed = apply(apply(SOLVED, ['x2']), inverseAll(twists))
    const guide = new Guide(mixed)
    assert.equal(guide.step.text, 'twistLift')
    const state = followAll(guide, mixed, [...TRICKS.liftBack, ...TRICKS.liftBack])
    assert.equal(guide.step.text, 'twistNext')
    assert.ok(isSolved(followUntil(guide, state, () => guide.finished)))
  })

  it('shows the way back after a wrong move in the lift backwards, also when it was stored in between', () => {
    const mixed = cornerAfter(5)
    const guide = new Guide(mixed)
    const [first, second, ...rest] = TRICKS.liftBack
    const state = followAll(guide, mixed, [first, second])
    const restored = storeAndRestore(guide, state)
    restored.follow('F', apply(state, ['F']))
    assert.ok(restored.isLost)
    assert.ok(stagesDone(followAll(restored, apply(state, ['F']), ["F'", ...rest])) > 2)
  })

  it('a copy from before the lift backwards still shows the simple way', () => {
    const mixed = cornerAfter(5)
    const guide = new Guide(mixed)
    const copy = guide.copy()
    followAll(guide, mixed, TRICKS.liftBack.slice(0, 1))
    assert.equal(copy.expected, 'R')
  })

  it('does not go along with the lift backwards where it is not shorter', () => {
    for (const count of [1, 3]) {
      assert.ok(!new Guide(cornerAfter(count)).accepts('U'), String(count))
    }
  })

  it('stops at the goal of an exercise', () => {
    const state = start()
    const guide = new Guide(state, 4)
    assert.equal(stagesDone(followUntil(guide, state, () => guide.finished)), 4)
  })

  /**
   * Follows one move of the guide, then makes a wrong one.
   * Returns the cube after that.
   */
  function goAstray(guide, state) {
    const { expected } = guide
    guide.follow(expected, apply(state, [expected]))
    const astray = apply(state, [expected, 'F'])
    guide.follow('F', astray)
    return astray
  }

  it('goes on after it was stored', () => {
    const state = start()
    const guide = new Guide(state)
    const astray = goAstray(guide, state)
    assert.equal(storeAndRestore(guide, astray).expected, guide.expected)
  })

  it('makes a new plan with the same goal when a stored step has no text', () => {
    const state = start()
    const guide = new Guide(state, 4)
    const { text } = guide.step
    guide.steps = guide.steps.map((step) => ({ ...step, text: 'renamed' }))
    const restored = storeAndRestore(guide, state)
    assert.equal(restored.step.text, text)
    assert.equal(stagesDone(followUntil(restored, state, () => restored.finished)), 4)
  })

  it('makes a new plan when a stored shortcut has no text', () => {
    const mixed = cornerAfter(5)
    const guide = new Guide(mixed)
    guide.step.shortcut.steps[0].text = 'renamed'
    const restored = storeAndRestore(guide, mixed)
    followAll(restored, mixed, TRICKS.liftBack.slice(0, 1))
    assert.equal(restored.step.text, 'liftBack')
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
