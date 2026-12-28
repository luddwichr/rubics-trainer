import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { SOLVED, apply, inverseAll, isSolved } from '../src/app/cube.ts'
import type { Move, State } from '../src/app/cube.ts'
import { Guide } from '../src/app/guide.ts'
import type { SavedGuide } from '../src/app/guide.ts'
import { TRICKS, stagesDone } from '../src/app/solver.ts'
import type { StepText } from '../src/app/texts.ts'
import { scrambled, seededExercise } from '../test-data/cubes.ts'

describe('Guide', () => {
  const start = () => seededExercise(3)
  /** The key of a text from another version of the app */
  const RENAMED = 'renamed' as StepText
  const storeAndRestore = (guide: Guide, state: State) =>
    Guide.restore(JSON.parse(JSON.stringify(guide)) as SavedGuide, state)

  /**
   * Follows the guide until the check holds.
   * Returns the cube after that.
   */
  function followUntil(guide: Guide, state: State, isThere: () => boolean) {
    while (!isThere()) {
      const move = guide.expected!
      state = apply(state, [move])
      guide.follow(move, state)
    }
    return state
  }

  /**
   * Makes the moves, whatever the guide expects.
   * Returns the cube after them.
   */
  function makeAll(guide: Guide, state: State, moves: readonly Move[]) {
    for (const move of moves) {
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

  it('shows the moves of the step with the next one, and the piece that glows', () => {
    const { lift } = TRICKS
    const state = apply(SOLVED, inverseAll(lift))
    const guide = new Guide(state)
    const { piece } = guide.hint
    assert.deepEqual(guide.hint, { moves: lift, index: 0, piece })
    assert.deepEqual(piece.toSorted(), ['g', 'o', 'w'])
    guide.follow('R', apply(state, ['R']))
    assert.deepEqual(guide.hint, { moves: lift, index: 1, piece })
  })

  it('shows only the way back after a wrong move, and nothing glows', () => {
    const state = start()
    const guide = new Guide(state)
    guide.follow('F', apply(state, ['F']))
    assert.deepEqual(guide.hint, { moves: ["F'"], index: 0, piece: [] })
  })

  it('leads back through several wrong moves, one after the other', () => {
    const state = start()
    const guide = new Guide(state)
    const next = guide.expected
    const astray = makeAll(guide, state, ['F', 'R', 'B'])
    makeAll(guide, astray, ["B'", "R'"])
    assert.equal(guide.expected, "F'")
    makeAll(guide, apply(state, ['F']), ["F'"])
    assert.equal(guide.expected, next)
  })

  it('makes a new plan when a move leaves the plan, but breaks nothing that is done', () => {
    const state = start()
    const guide = new Guide(state)
    const move = (['U', "U'"] as const).find((turn) => !guide.accepts(turn))!
    const { planNumber } = guide
    const after = makeAll(guide, state, [move])
    assert.ok(!guide.isLost)
    assert.equal(guide.planNumber, planNumber + 1)
    assert.ok(isSolved(followUntil(guide, after, () => guide.finished)))
  })

  it('makes a new plan after 13 wrong moves, instead of leading all the way back', () => {
    const state = start()
    const guide = new Guide(state)
    // None of them undoes the one before.
    const wrong = Array.from({ length: 13 }, (_, i) => (['F', 'R', 'B', 'L'] as const)[i % 4]!)
    const astray = makeAll(guide, state, wrong.slice(0, 12))
    assert.ok(guide.isLost)
    const after = makeAll(guide, astray, wrong.slice(12))
    assert.ok(!guide.isLost)
    assert.ok(isSolved(followUntil(guide, after, () => guide.finished)))
  })

  it('helps again when the user turns a cube that was finished', () => {
    const guide = new Guide(SOLVED)
    assert.ok(guide.finished)
    assert.ok(!guide.accepts('R'))
    makeAll(guide, SOLVED, ['R'])
    assert.ok(!guide.finished)
    assert.equal(guide.stage, stagesDone(apply(SOLVED, ['R'])))
  })

  it('shows the way back after a wrong move in the middle of a trick', () => {
    const mixed = start()
    const guide = new Guide(mixed)
    const state = followUntil(guide, mixed, () => guide.step.text.startsWith('ride') && guide.hint.index === 3)
    const next = guide.expected
    const astray = makeAll(guide, state, ['F'])
    assert.ok(guide.isLost)
    assert.equal(guide.expected, "F'")
    makeAll(guide, astray, ["F'"])
    assert.ok(!guide.isLost)
    assert.equal(guide.expected, next)
  })

  it('accepts a double turn in both directions', () => {
    const mixed = seededExercise(1)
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

  const rides = (count: number) => Array.from({ length: count }, () => TRICKS.lift).flat()
  const cornerAfter = (count: number) => apply(SOLVED, inverseAll(rides(count)))
  /** Makes all moves, each of which the guide has to accept. */
  function followAll(guide: Guide, state: State, moves: readonly Move[]) {
    for (const move of moves) {
      assert.ok(guide.accepts(move), move)
      state = makeAll(guide, state, [move])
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
    const twists: Move[] = [...rides(4), 'D', ...rides(2), "D'"]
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
    const state = followAll(guide, mixed, TRICKS.liftBack.slice(0, 2))
    const restored = storeAndRestore(guide, state)
    restored.follow('F', apply(state, ['F']))
    assert.ok(restored.isLost)
    assert.ok(stagesDone(followAll(restored, apply(state, ['F']), ["F'", ...TRICKS.liftBack.slice(2)])) > 2)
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
  function goAstray(guide: Guide, state: State) {
    return makeAll(guide, state, [guide.expected!, 'F'])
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
    guide.steps = guide.steps.map((step) => ({ ...step, text: RENAMED }))
    const restored = storeAndRestore(guide, state)
    assert.equal(restored.step.text, text)
    assert.equal(stagesDone(followUntil(restored, state, () => restored.finished)), 4)
  })

  it('makes a new plan when a stored shortcut has no text', () => {
    const mixed = cornerAfter(5)
    const guide = new Guide(mixed)
    guide.step.shortcut!.steps[0]!.text = RENAMED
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
