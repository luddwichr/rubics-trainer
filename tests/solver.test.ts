import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import {
  ALL_CENTERS,
  CORNERS,
  EDGES,
  F,
  SOLVED,
  apply,
  center,
  colorsOf,
  findPiece,
  homeColor,
  inverseAll,
  isSolved,
  parse,
  sameColors,
  scramble,
  slotDone,
  solvedCube,
} from '../src/app/cube.ts'
import type { Piece, Slot, State } from '../src/app/cube.ts'
import { findProblem } from '../src/app/problem.ts'
import { TRICKS, nextPlan, solve, stagesDone } from '../src/app/solver.ts'
import type { Step } from '../src/app/solver.ts'
import type { StepText } from '../src/app/texts.ts'
import { scrambled, seededRandom } from '../test-data/cubes.ts'

const TOP_EDGES: readonly Slot[] = EDGES.slice(0, 4)
const MIDDLE_EDGES: readonly Slot[] = EDGES.slice(8)
const isLeafOnTop = (state: State, slot: Slot) => TOP_EDGES.includes(slot) && state[slot[0]!] === 'w'
const isLeafPlaced = (state: State, slot: Slot) => isLeafOnTop(state, slot) || slotDone(state, slot)
/** The slots of the leaves that are on top, or already in their place at the bottom */
const placedLeaves = (state: State) =>
  EDGES.filter((slot) => colorsOf(state, slot).includes('w') && isLeafPlaced(state, slot))

describe('solver', () => {
  describe('with 1000 scrambled cubes', () => {
    const MOST_MOVES = 400
    let runs: ReturnType<typeof run>[]

    /**
     * Solves a cube plan by plan.
     * Notes the stage that each plan names, and how many are done before and after it.
     */
    function run(seed: number) {
      const plans: { stage: number; start: State; steps: Step[]; doneBefore: number; doneAfter: number }[] = []
      let state: State = scrambled(seed)
      let count = 0
      while (!isSolved(state) && count < MOST_MOVES) {
        const doneBefore = stagesDone(state)
        const { steps, stage } = nextPlan(state)!
        const start = state
        const moves = steps.flatMap((step) => step.moves)
        count += moves.length
        state = apply(state, moves)
        plans.push({ stage, start, steps, doneBefore, doneAfter: stagesDone(state) })
      }
      return { seed, plans, count }
    }

    // All tests share the runs, because making them takes longest.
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
        const { earlier: upright } = steps.find(({ text }) => text !== 'yellowTop')!
        assert.ok(placedLeaves(steps.at(-1)!.after).length > placedLeaves(upright).length, steps.at(-1)!.name)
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
          const isOnTheWay = text === 'petalSide' && MIDDLE_EDGES.includes(slot)
          assert.ok(isLeafPlaced(after, slot) || isOnTheWay, name)
        }
      }
    })
  })

  /** All steps to a solved cube for some mixed cubes, each with the cube before and after it */
  const stepsOfSomeCubes = () =>
    Array.from({ length: 20 }, (_, seed) => {
      let state: State = scrambled(seed)
      return solve(state).steps.map((step) => {
        const earlier = state
        state = apply(state, step.moves)
        return { ...step, earlier, after: state, name: `cube ${seed}, ${step.text}` }
      })
    }).flat()

  it('the tip about a new edge for the middle turns the cube until the matching middle is in front', () => {
    const fits = (state: State, piece: Piece) => {
      const [, side] = findPiece(state, piece)
      return state[side!] === center(state, F)
    }
    const holds = stepsOfSomeCubes().filter(({ text }) => text === 'edgeHold')
    assert.ok(holds.length)
    for (const { earlier, after, piece, name } of holds) {
      assert.ok(!fits(earlier, piece) && fits(after, piece), name)
    }
  })

  it('the glowing corner or edge ends up where its text says', () => {
    const [top, , , , bottom] = CORNERS
    const places: Partial<Record<StepText, readonly Slot[]>> = {
      cornerAbove: [top!],
      cornerStuckHold: [bottom!],
      cornerStuck: CORNERS.slice(0, 4),
      edgeStuckHold: [EDGES[8]!],
      swapHold: [top!],
      twistHold: [bottom!],
      twistNext: [bottom!],
    }
    const found = new Set<StepText>()
    for (const { text, after, piece, name } of stepsOfSomeCubes()) {
      const expected = places[text]
      if (expected) {
        found.add(text)
        assert.ok(expected.includes(findPiece(after, piece)), name)
      }
    }
    assert.deepEqual([...found].toSorted(), Object.keys(places).toSorted())
  })

  it('the tips name the hook or the bar that is really on top, before and after it is turned', () => {
    const steps = stepsOfSomeCubes().filter(({ text }) => /^(bar|hook|door)/.test(text))
    const yellowEdges = (state: State) => TOP_EDGES.map(([i]) => state[i!] === 'y')
    for (const { text, earlier, name } of steps) {
      const [right, front, left, back] = yellowEdges(earlier)
      const shape = right !== left ? 'hook' : right || front ? 'bar' : 'dot'
      assert.ok(text.toLowerCase().includes(shape), name)
      if (text === 'doorHook') {
        assert.ok(left && back, name)
      }
      if (text === 'doorBar') {
        assert.ok(left && right, name)
      }
    }
    assert.equal(new Set(steps.map(({ text }) => text)).size, 5)
  })

  it('takes a corner that is already above its place before others that need turns first', () => {
    const above = CORNERS[0]!
    const place = CORNERS[4]!
    const setUps = stepsOfSomeCubes().filter(({ text }) => ['cornerHold', 'cornerAbove'].includes(text))
    assert.ok(setUps.length)
    for (const { earlier, name } of setUps) {
      const home = place.map((i) => homeColor(earlier, i))
      assert.ok(!sameColors(colorsOf(earlier, above), home), name)
    }
  })

  it('solves cubes with other middles', () => {
    const random = seededRandom(1)
    for (const centers of ALL_CENTERS) {
      for (let i = 0; i < 20; i++) {
        const state = apply(solvedCube(centers), scramble(25, random))
        assert.equal(findProblem(state), null)
        assert.ok(isSolved(solve(state).state))
      }
    }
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
      const { steps } = nextPlan(apply(SOLVED, inverseAll(trick)))!
      assert.deepEqual(
        steps.map(({ text }) => text),
        texts,
      )
    })
  }

  it('gets a stuck edge out with the four steps of a change', () => {
    const { changeRight } = TRICKS
    const { steps } = nextPlan(apply(SOLVED, inverseAll([...changeRight, "y'", 'U', ...changeRight])))!
    assert.deepEqual(
      steps.map(({ text }) => text).filter((text) => text !== 'edgeStuckHold'),
      ['edgeStuck', 'rideRight', 'changeToLeft', 'rideLeft'],
    )
  })

  it('riding the lift backwards leads to the same cube as the rides it replaces', () => {
    const texts = new Set<StepText>()
    for (let seed = 0; seed < 20; seed++) {
      let state: State = scrambled(seed)
      const { steps } = solve(state)
      steps.forEach(({ shortcut, text, moves }, i) => {
        if (shortcut) {
          texts.add(text)
          const movesOf = (part: Step[]) => part.flatMap((step) => step.moves)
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
    const texts = nextPlan(upsideDown)!.steps.map((step) => step.text)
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
