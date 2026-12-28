// Finds out why no real cube can look like a painted or photographed one.

import { COLORS, CORNERS, EDGES, FACES, center, faceOf, homeColor, slotDone } from './cube.ts'
import type { Color, Slot, State, Sticker } from './cube.ts'

export type Problem =
  | { kind: 'empty' }
  | { kind: 'count'; color: Color; count: number }
  /** The stickers of all pieces that cannot be there */
  | { kind: 'piece'; stickers: readonly number[] }
  /** The stickers of the twisted piece, or none if it is not clear which one it is */
  | { kind: 'twist'; stickers: readonly number[] }

interface Piece {
  /** The number of its own place among the slots, or -1 if no cube has a piece like this */
  home: number
  /** How often it is turned on the spot */
  twist: number
}
interface Placed extends Piece {
  slot: Slot
}

/** All pieces in all their twists, by the sides that their colors belong to, like '012' for U, R and F */
const piecesOf = (slots: readonly Slot[]) =>
  new Map<string, Piece>(
    slots.flatMap((slot, home) => {
      const sides = slot.map(faceOf).join('')
      return slot.map((_, i) => [sides.slice(i) + sides.slice(0, i), { home, twist: (slot.length - i) % slot.length }])
    }),
  )
const CORNER_PIECES = piecesOf(CORNERS)
const EDGE_PIECES = piecesOf(EDGES)
const UNKNOWN: Piece = { home: -1, twist: 0 }

function readPieces(state: State, slots: readonly Slot[], pieces: ReadonlyMap<string, Piece>): Placed[] {
  const sides = new Map<Sticker, number>(FACES.map((face) => [center(state, face), face]))
  return slots.map((slot) => {
    const { home, twist } = pieces.get(slot.map((i) => sides.get(state[i]!)).join('')) ?? UNKNOWN
    return { slot, home, twist }
  })
}
const readCorners = (state: State) => readPieces(state, CORNERS, CORNER_PIECES)
const readEdges = (state: State) => readPieces(state, EDGES, EDGE_PIECES)

/** The pieces that no cube has, and all copies of a piece that is there more than once */
const findImpossible = (placed: readonly Placed[]) =>
  placed.filter(({ home }) => home < 0 || placed.filter((other) => other.home === home).length > 1)

/** Turns of the cube never change the sum of all twists, apart from full rounds. */
const isTwisted = (placed: readonly Placed[]) =>
  placed.reduce((sum, { twist }) => sum + twist, 0) % placed[0]!.slot.length !== 0

/** Whether it takes an odd number of swaps to bring all pieces home */
function isOddOrder(placed: readonly Placed[]) {
  let isOdd = false
  placed.forEach(({ home }, i) => {
    for (const earlier of placed.slice(0, i)) {
      if (earlier.home > home) {
        isOdd = !isOdd
      }
    }
  })
  return isOdd
}

const canBeSolved = (corners: readonly Placed[], edges: readonly Placed[]) =>
  !isTwisted(corners) && !isTwisted(edges) && isOddOrder(corners) === isOddOrder(edges)

/** A piece with yellow only has to show yellow on the yellow side, because the last layer gets its order at the end. */
function isOff(state: State, slot: Slot) {
  const yellow = slot.find((i) => state[i] === 'y')
  return yellow === undefined ? !slotDone(state, slot) : homeColor(state, yellow) !== 'y'
}

/** The colors prove that something is twisted, but only a single piece that is off shows which one. */
function findOnlyOff(state: State, slots: readonly Slot[]): Slot {
  const [first, ...others] = slots.filter((slot) => isOff(state, slot))
  return first && !others.length ? first : []
}

/** At most one piece, because the mouse talks about a single one. */
function findTwisted(state: State, corners: readonly Placed[], edges: readonly Placed[]): Slot {
  const edge = isTwisted(edges) ? findOnlyOff(state, EDGES) : []
  return edge.length || !isTwisted(corners) ? edge : findOnlyOff(state, CORNERS)
}

/**
 * Whether the pieces make a real cube.
 * Expects nine stickers of every color.
 */
export function isRealCube(state: State) {
  const corners = readCorners(state)
  // The search for tilted sides asks for thousands of cubes, and the corners already rule out most of them.
  if (findImpossible(corners).length) {
    return false
  }
  const edges = readEdges(state)
  return !findImpossible(edges).length && canBeSolved(corners, edges)
}

function findWrongPieces(state: State): Problem | null {
  const corners = readCorners(state)
  const edges = readEdges(state)
  const impossible = [...findImpossible(corners), ...findImpossible(edges)]
  if (impossible.length) {
    return { kind: 'piece', stickers: impossible.flatMap(({ slot }) => slot) }
  }
  return canBeSolved(corners, edges) ? null : { kind: 'twist', stickers: findTwisted(state, corners, edges) }
}

/**
 * Checks whether a real cube can look like this.
 * Returns null if so, otherwise what is wrong.
 */
export function findProblem(state: State): Problem | null {
  if (state.includes('x')) {
    return { kind: 'empty' }
  }
  for (const color of COLORS) {
    const count = state.filter((c) => c === color).length
    if (count !== 9) {
      return { kind: 'count', color, count }
    }
  }
  return findWrongPieces(state)
}
