import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { SOLVED, apply, colorsOf } from '../src/app/cube.ts'
import type { State, Sticker } from '../src/app/cube.ts'
import { findProblem } from '../src/app/problem.ts'
import { scrambled } from '../test-data/cubes.ts'

describe('findProblem', () => {
  it('accepts every cube that can be reached by turning', () => {
    for (let seed = 0; seed < 50; seed++) {
      assert.equal(findProblem(apply(scrambled(seed), ['x', "z'"])), null)
    }
  })

  const problemWith = (changes: Record<number, Sticker>) => findProblem(Object.assign([...SOLVED], changes))

  it('reports a sticker without a color', () => {
    assert.deepEqual(problemWith({ 0: 'x' }), { kind: 'empty' })
  })

  it('reports a color with the wrong count', () => {
    assert.deepEqual(problemWith({ 0: 'r' }), { kind: 'count', color: 'y', count: 8 })
  })

  it('reports a twisted piece', () => {
    assert.deepEqual(problemWith({ 7: 'g', 19: 'y' }), { kind: 'twist', stickers: [7, 19] })
    assert.deepEqual(problemWith({ 8: 'o', 9: 'g', 20: 'y' }), { kind: 'twist', stickers: [8, 9, 20] })
  })

  it('reports two swapped pieces, but not which ones', () => {
    assert.deepEqual(problemWith({ 19: 'o', 10: 'g' }), { kind: 'twist', stickers: [] })
    assert.deepEqual(problemWith({ 7: 'w', 28: 'y' }), { kind: 'twist', stickers: [] })
  })

  it('reports pieces that no cube has', () => {
    assert.deepEqual(problemWith({ 46: 'w', 34: 'b' }), { kind: 'piece', stickers: [1, 46, 34, 52] })
  })

  it('reports a mirrored corner', () => {
    assert.deepEqual(problemWith({ 9: 'g', 20: 'o' }), { kind: 'piece', stickers: [8, 9, 20] })
  })

  it('reports both copies of a piece that is there twice', () => {
    // The edge with yellow and blue now looks like the one with white and blue, and the one with white and green like
    // the one with yellow and green.
    const problem = problemWith({ 1: 'w', 28: 'y' })
    assert.deepEqual(problem, { kind: 'piece', stickers: [7, 19, 1, 46, 28, 25, 34, 52] })
  })

  const ONE_FLIPPED_EDGE = [...'yyboyyyyrgbooooooobrybbbbbbwwwwwwwwwgyrrrrrrrygogggggg'] as Sticker[]
  const placesOf = (state: State, turns: Parameters<typeof apply>[1]) => {
    const problem = findProblem(apply(state, turns))
    assert.ok(problem?.kind === 'twist')
    // Where the stickers were before the turns
    const before = apply([...state.keys()], turns)
    return colorsOf(before, problem.stickers).toSorted((a, b) => a - b)
  }

  const HOLDS = ['', 'x', "x'", 'x2', 'z', "z'", 'x y', "z' y y"] as const

  it('finds the only edge of the last layer that is flipped, however the cube is held', () => {
    for (const turns of HOLDS) {
      assert.deepEqual(placesOf(ONE_FLIPPED_EDGE, turns), [3, 37], turns)
    }
  })

  it('finds the only corner that is twisted, however the cube is held', () => {
    const twisted = Object.assign([...SOLVED], { 8: 'o', 9: 'g', 20: 'y' })
    for (const turns of HOLDS) {
      assert.deepEqual(placesOf(twisted, turns), [8, 9, 20], turns)
    }
  })

  it('finds the only twisted corner when it is not clear which edge is flipped', () => {
    const threeEdges = { 7: 'g', 19: 'y', 5: 'o', 10: 'y', 3: 'r', 37: 'y' } as const
    const problem = problemWith({ ...threeEdges, 8: 'o', 9: 'g', 20: 'y' })
    assert.deepEqual(problem, { kind: 'twist', stickers: [8, 9, 20] })
  })

  it('finds only the edge when an edge and a corner are twisted', () => {
    const problem = problemWith({ 7: 'g', 19: 'y', 0: 'b', 36: 'y', 47: 'r' })
    assert.deepEqual(problem, { kind: 'twist', stickers: [7, 19] })
  })

  it('does not guess which edge of a mixed cube is flipped', () => {
    const flipped = Object.assign([...SOLVED], { 7: 'g', 19: 'y' })
    assert.deepEqual(findProblem(apply(flipped, "R U F' L D' B R'")), { kind: 'twist', stickers: [] })
  })
})
