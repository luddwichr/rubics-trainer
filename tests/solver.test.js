import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { MOVES, SOLVED, apply, findProblem, inverseAll, isSolved, moveFor, parse, scramble } from '../dist/js/cube.js'
import { nextPlan, solve, stagesDone } from '../dist/js/solver.js'
import { scrambled, seededRandom } from './helpers.js'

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
        const moves = steps.flatMap((step) => step.moves)
        count += moves.length
        state = apply(state, moves)
        plans.push({ stage, doneBefore, doneAfter: stagesDone(state) })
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
  })

  it('works however the cube is held', () => {
    for (const hold of ['x', "x'", 'z', "z'", 'x2', "x y z'"]) {
      assert.ok(isSolved(solve(apply(scrambled(7), hold)).state), hold)
    }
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
