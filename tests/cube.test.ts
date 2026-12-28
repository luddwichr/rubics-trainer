import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ALL_CENTERS,
  D,
  F,
  MOVES,
  SOLVED,
  U,
  apply,
  findProblem,
  followArrow,
  inverseAll,
  isSolved,
  moveFor,
  scramble,
} from '../src/app/cube.ts'
import type { Sticker } from '../src/app/cube.ts'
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
