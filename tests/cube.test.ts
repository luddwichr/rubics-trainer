import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ALL_CENTERS,
  CORNERS,
  D,
  EDGES,
  F,
  MOVES,
  R,
  SOLVED,
  U,
  apply,
  colorsOf,
  findProblem,
  followArrow,
  inverseAll,
  isSolved,
  moveFor,
  scramble,
  turnToShow,
} from '../src/app/cube.ts'
import type { State, Sticker } from '../src/app/cube.ts'
import { scrambled, seededRandom } from '../test-data/cubes.ts'

const repeat = (moves: string, count: number) => Array.from({ length: count }, () => moves).join(' ')

describe('cube', () => {
  it('every move done four times leads back to the start', () => {
    const start = scrambled(1)
    for (const move of Object.keys(MOVES)) {
      assert.deepEqual(apply(start, repeat(move, 4)), start, move)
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

  it('mixes with as many moves as asked, none of which undoes or repeats another one', () => {
    for (let seed = 0; seed < 100; seed++) {
      const moves = scramble(25, seededRandom(seed))
      assert.equal(moves.length, 25)
      moves.forEach((move, i) => {
        const [one, two] = [moves[i + 1], moves[i + 2]].map((later) => later?.[0])
        assert.notEqual(one, move[0], moves.join(' '))
        const isOpposite = ['UD', 'RL', 'FB'].some((sides) => sides.includes(move[0]!) && !!one && sides.includes(one))
        assert.ok(!isOpposite || two !== move[0], moves.join(' '))
      })
    }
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
    ] as const
    const numbered = SOLVED.map((_, i) => i)
    for (const [key, from, to] of crossings) {
      const { sticker, turn } = followArrow(from, key)!
      assert.equal(apply(numbered, [turn!])[sticker], to, key)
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

describe('the middles of all cubes', () => {
  it('are six different ones, with yellow on top, green in front and white at the bottom', () => {
    assert.equal(new Set(ALL_CENTERS.map(String)).size, 6)
    for (const centers of ALL_CENTERS) {
      assert.deepEqual([centers[U], centers[F], centers[D]], ['y', 'g', 'w'])
      assert.equal(new Set(centers).size, 6)
    }
  })
})

describe('turnToShow', () => {
  const isOnShownSide = (sticker: number) => [U, F, R].some((face) => Math.floor(sticker / 9) === face)
  const hidden = [...EDGES, ...CORNERS].filter((slot) => !slot.some(isOnShownSide))

  it('brings every piece that is out of sight to the top, the front or the right', () => {
    assert.equal(hidden.length, 4)
    for (const slot of hidden) {
      const turn = turnToShow(slot)
      assert.ok(turn, String(slot))
      const before = apply([...SOLVED.keys()], [turn])
      assert.ok(
        slot.some((i) => isOnShownSide(before.indexOf(i))),
        String(slot),
      )
    }
  })

  it('leaves the cube alone when the piece is in sight already', () => {
    for (const slot of [...EDGES, ...CORNERS].filter((one) => !hidden.includes(one))) {
      assert.equal(turnToShow(slot), null, String(slot))
    }
  })
})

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
