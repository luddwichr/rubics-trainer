import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import {
  EDGES,
  F,
  MOVES,
  SOLVED,
  apply,
  center,
  colorsOf,
  findPiece,
  findProblem,
  followArrow,
  inverseAll,
  isSolved,
  moveFor,
  parse,
  scramble,
  slotDone,
} from '../dist/js/cube.js'
import { TRICKS, nextPlan, solve, stagesDone } from '../dist/js/solver.js'
import { scrambled, seededRandom } from './helpers.js'

const TOP_EDGES = EDGES.slice(0, 4)
const isLeafOnTop = (state, slot) => TOP_EDGES.includes(slot) && state[slot[0]] === 'w'
const isLeafPlaced = (state, slot) => isLeafOnTop(state, slot) || slotDone(state, slot)
/** The slots of the leaves that are on top, or already in their place at the bottom */
const placedLeaves = (state) => EDGES.filter((slot) => colorsOf(state, slot).includes('w') && isLeafPlaced(state, slot))

const repeat = (moves, count) => Array(count).fill(moves).join(' ')

describe('cube', () => {
  it('every move done four times leads back to the start', () => {
    const start = scrambled(1)
    for (const move of Object.keys(MOVES)) {
      assert.deepEqual(apply(start, [move, move, move, move]), start, move)
    }
  })

  it('knows the order of well-known move sequences', () => {
    assert.ok(isSolved(apply(SOLVED, repeat("R U R' U'", 6))))
    assert.ok(!isSolved(apply(SOLVED, repeat("R U R' U'", 3))))
    assert.ok(isSolved(apply(SOLVED, repeat("R U R' U R U2 R'", 6))))
  })

  it('a whole turn equals the turns of its three slices', () => {
    const start = scrambled(2)
    assert.deepEqual(apply(start, 'x'), apply(start, "R M' L'"))
    assert.deepEqual(apply(start, 'y'), apply(start, "U E' D'"))
    assert.deepEqual(apply(start, 'z'), apply(start, "F S B'"))
  })

  it('undoes a sequence with its inverse', () => {
    const moves = scramble(30, seededRandom(3))
    assert.deepEqual(apply(apply(SOLVED, moves), inverseAll(moves)), SOLVED)
  })

  it('an arrow key leads to the next sticker of the front and skips the middle', () => {
    assert.deepEqual(followArrow(18, 'ArrowRight'), { sticker: 19, turn: null })
    assert.deepEqual(followArrow(18, 'ArrowDown'), { sticker: 21, turn: null })
    assert.deepEqual(followArrow(21, 'ArrowRight'), { sticker: 23, turn: null })
    assert.deepEqual(followArrow(25, 'ArrowUp'), { sticker: 19, turn: null })
  })

  it('an arrow key past the edge leads to the touching sticker of the next side', () => {
    // Pairs of stickers that touch across an edge of the front
    const crossings = [
      ['ArrowUp', 18, 6],
      ['ArrowDown', 26, 29],
      ['ArrowLeft', 21, 41],
      ['ArrowRight', 23, 12],
    ]
    const numbered = SOLVED.map((_, i) => i)
    for (const [key, from, to] of crossings) {
      const { sticker, turn } = followArrow(from, key)
      assert.equal(apply(numbered, [turn])[sticker], to, key)
    }
  })

  it('other keys lead nowhere', () => {
    assert.equal(followArrow(18, 'a'), null)
  })

  it('finds the name of a swiped move', () => {
    assert.equal(moveFor(0, 1, -1), 'R')
    assert.equal(moveFor(1, -1, 1), 'D')
    assert.equal(moveFor(0, 0, -1), "M'")
  })
})

describe('findProblem', () => {
  it('accepts every cube that can be reached by turning', () => {
    for (let seed = 0; seed < 50; seed++) {
      assert.equal(findProblem(apply(scrambled(seed), ['x', "z'"])), null)
    }
  })

  const problemWith = (changes) => findProblem(Object.assign([...SOLVED], changes))

  it('reports a sticker without a color', () => {
    assert.deepEqual(problemWith({ 0: 'x' }), { kind: 'empty' })
  })

  it('reports a color with the wrong count', () => {
    assert.deepEqual(problemWith({ 0: 'r' }), { kind: 'count', color: 'y', count: 8 })
  })

  it('reports a twisted piece', () => {
    assert.deepEqual(problemWith({ 7: 'g', 19: 'y' }), { kind: 'twist' })
    assert.deepEqual(problemWith({ 8: 'o', 9: 'g', 20: 'y' }), { kind: 'twist' })
  })

  it('reports two swapped pieces like a twisted one', () => {
    assert.deepEqual(problemWith({ 19: 'o', 10: 'g' }), { kind: 'twist' })
    assert.deepEqual(problemWith({ 7: 'w', 28: 'y' }), { kind: 'twist' })
  })

  it('reports pieces that no cube has', () => {
    assert.deepEqual(problemWith({ 1: 'w', 28: 'y' }), { kind: 'piece' })
  })
})

describe('solver', () => {
  describe('with 1000 scrambled cubes', () => {
    const MOST_MOVES = 400
    let runs

    /**
     * Solves a cube plan by plan.
     * Notes the stage that each plan names, and how many are done before and after it.
     */
    function run(seed) {
      const plans = []
      let state = scrambled(seed)
      let count = 0
      while (!isSolved(state) && count < MOST_MOVES) {
        const doneBefore = stagesDone(state)
        const { steps, stage } = nextPlan(state)
        const start = state
        const moves = steps.flatMap((step) => step.moves)
        count += moves.length
        state = apply(state, moves)
        plans.push({ stage, start, steps, doneBefore, doneAfter: stagesDone(state) })
      }
      return { seed, plans, count }
    }

    // All tests share the runs, which take a few seconds.
    before(() => {
      runs = Array.from({ length: 1000 }, (_, seed) => run(seed))
    })

    it('solves each of them in less than 400 moves', () => {
      for (const { seed, count } of runs) {
        assert.ok(count < MOST_MOVES, `seed ${seed} takes too long`)
      }
    })

    it('every plan belongs to the first stage that is not done', () => {
      for (const { seed, plans } of runs) {
        for (const { stage, doneBefore } of plans) {
          assert.equal(stage, doneBefore, `seed ${seed}, stage ${doneBefore}`)
        }
      }
    })

    it('no plan ever loses a finished stage', () => {
      for (const { seed, plans } of runs) {
        for (const { doneBefore, doneAfter } of plans) {
          assert.ok(doneAfter >= doneBefore, `seed ${seed}, stage ${doneBefore}`)
        }
      }
    })

    /** The steps of every plan for a leaf, each with the cube before and after it, and all later moves */
    function leafPlans() {
      const plans = runs.flatMap((r) => r.plans.filter(({ stage }) => stage === 0))
      return plans.map(({ start, steps }) => {
        let state = start
        return steps.map((step, i) => {
          const earlier = state
          state = apply(state, step.moves)
          const rest = steps.slice(i + 1).flatMap(({ moves }) => moves)
          return { ...step, earlier, after: state, rest, name: `${step.text} ${step.moves.join(' ')}` }
        })
      })
    }

    it('a step for a leaf never mixes turns of the top with others, and has its own text for them', () => {
      for (const { text, moves, name } of leafPlans().flat()) {
        const topTurns = moves.filter((move) => move.startsWith('U'))
        assert.equal(topTurns.length, text === 'petalRoom' ? moves.length : 0, name)
      }
    })

    it('nothing glows while the top makes room, because the leaf in the way is a different one', () => {
      for (const { piece, text, name } of leafPlans().flat()) {
        assert.equal(piece.length, ['petalRoom', 'yellowTop'].includes(text) ? 0 : 2, name)
      }
    })

    it('every plan for a leaf adds one', () => {
      for (const steps of leafPlans()) {
        const { earlier: upright } = steps.find(({ text }) => text !== 'yellowTop')
        assert.ok(placedLeaves(steps.at(-1).after).length > placedLeaves(upright).length, steps.at(-1).name)
      }
    })

    it('the top only turns when a leaf is in the way', () => {
      for (const { earlier: state, rest, name } of leafPlans()
        .flat()
        .filter(({ text }) => text === 'petalRoom')) {
        const withoutTurn = apply(state, rest)
        const leaves = TOP_EDGES.filter((slot) => isLeafOnTop(state, slot)).map((slot) => colorsOf(state, slot))
        assert.ok(
          leaves.some((leaf) => !isLeafPlaced(withoutTurn, findPiece(withoutTurn, leaf))),
          name,
        )
      }
    })

    it('the glowing leaf gets where the text of its step says', () => {
      for (const { text, piece, after, name } of leafPlans().flat()) {
        if (['petalMiddle', 'petalBottom', 'petalSide'].includes(text)) {
          const slot = findPiece(after, piece)
          const isOnTheWay = text === 'petalSide' && EDGES.slice(8).includes(slot)
          assert.ok(isLeafPlaced(after, slot) || isOnTheWay, name)
        }
      }
    })
  })

  it('the tip about a new edge for the middle turns the cube until the matching middle is in front', () => {
    const fits = (state, piece) => {
      const [, side] = findPiece(state, piece)
      return state[side] === center(state, F)
    }
    let count = 0
    for (let seed = 0; seed < 20; seed++) {
      let state = scrambled(seed)
      for (const { text, moves, piece } of solve(state).steps) {
        const after = apply(state, moves)
        if (text === 'edgeHold') {
          count++
          assert.ok(!fits(state, piece) && fits(after, piece), `cube ${seed}`)
        }
        state = after
      }
    }
    assert.ok(count > 0)
  })

  it('works however the cube is held', () => {
    for (const hold of ['x', "x'", 'z', "z'", 'x2', "x y z'"]) {
      assert.ok(isSolved(solve(apply(scrambled(7), hold)).state), hold)
    }
  })

  for (const [side, texts] of [
    ['right', ['runUpLeft', 'rideRight', 'changeToLeft', 'rideLeft']],
    ['left', ['runUpRight', 'rideLeft', 'changeToRight', 'rideRight']],
  ]) {
    it(`brings an edge to the ${side} in four steps: run-up, lift, turn of the whole cube, other lift`, () => {
      const trick = side === 'right' ? TRICKS.changeRight : TRICKS.changeLeft
      const { steps } = nextPlan(apply(SOLVED, inverseAll(trick)))
      assert.deepEqual(
        steps.map(({ text }) => text),
        texts,
      )
    })
  }

  it('gets a stuck edge out with the four steps of a change', () => {
    const { changeRight } = TRICKS
    const { steps } = nextPlan(apply(SOLVED, inverseAll([...changeRight, "y'", 'U', ...changeRight])))
    assert.deepEqual(
      steps.map(({ text }) => text).filter((text) => text !== 'edgeStuckHold'),
      ['edgeStuck', 'rideRight', 'changeToLeft', 'rideLeft'],
    )
  })

  it('riding the lift backwards leads to the same cube as the rides it replaces', () => {
    const texts = new Set()
    for (let seed = 0; seed < 20; seed++) {
      let state = scrambled(seed)
      const { steps } = solve(state)
      steps.forEach(({ shortcut, text, moves }, i) => {
        if (shortcut) {
          texts.add(text)
          const movesOf = (part) => part.flatMap((step) => step.moves)
          const rides = movesOf(steps.slice(i, i + shortcut.replaces))
          const back = movesOf(shortcut.steps)
          assert.ok(back.length < rides.length)
          assert.deepEqual(apply(state, back), apply(state, rides))
        }
        state = apply(state, moves)
      })
    }
    assert.deepEqual([...texts].toSorted(), ['cornerLift', 'twistLift'])
  })

  it('leaves a cube on its head for the last corners', () => {
    const upsideDown = apply(solve(scrambled(1), 7).state, 'x2 y')
    const texts = nextPlan(upsideDown).steps.map((step) => step.text)
    assert.ok(!texts.includes('yellowTop') && !texts.includes('headstand'), texts.join())
    assert.ok(isSolved(solve(upsideDown).state))
  })

  it('makes the yellow cross in three, two or one rounds, as the lesson says', () => {
    for (let seed = 0; seed < 100; seed++) {
      const { state } = solve(scrambled(seed), 4)
      const texts = solve(state, 5)
        .steps.map((s) => s.text)
        .filter((t) => t.startsWith('door'))
      assert.ok(['', 'doorBar', 'doorHook,doorBar', 'doorDot,doorHook,doorBar'].includes(texts.join()), texts.join())
    }
  })

  it('counts the stages of a solved cube, also after a whole turn', () => {
    assert.equal(stagesDone(SOLVED), 8)
    assert.equal(stagesDone(apply(SOLVED, parse('x y'))), 8)
  })
})
