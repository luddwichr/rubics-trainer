// The cube as 54 stickers, in the order U R F D L B, each face row by row.
// x points right, y up, z towards the viewer.
// The middle stickers move too, so the state also knows how the cube is held.

export type Color = 'y' | 'w' | 'g' | 'o' | 'b' | 'r'
/** An "x" is a sticker whose color is still open or does not matter. */
export type Sticker = Color | 'x'
/** The colors of all 54 stickers */
export type State = readonly Sticker[]
/** The colors of a corner or an edge */
export type Piece = readonly Sticker[]
/** The places of the stickers of a corner or an edge */
export type Slot = readonly number[]

export type Axis = 0 | 1 | 2
export type Vector = readonly [number, number, number]

export const AXES = [0, 1, 2] as const
export const vector = (valueOf: (axis: Axis) => number): Vector => [valueOf(0), valueOf(1), valueOf(2)]
/** The axis of a vector that points along one of them */
export const axisOf = ([x, y]: Vector): Axis => (x ? 0 : y ? 1 : 2)

const AXIS_FACES: { n: Vector; at: (row: number, column: number) => Vector }[] = [
  { n: [0, 1, 0], at: (r, c) => [c - 1, 1, r - 1] },
  { n: [1, 0, 0], at: (r, c) => [1, 1 - r, 1 - c] },
  { n: [0, 0, 1], at: (r, c) => [c - 1, 1 - r, 1] },
  { n: [0, -1, 0], at: (r, c) => [c - 1, -1, 1 - r] },
  { n: [-1, 0, 0], at: (r, c) => [-1, 1 - r, c - 1] },
  { n: [0, 0, -1], at: (r, c) => [1 - c, 1 - r, -1] },
]

export const [U, R, F, D, L, B] = [0, 1, 2, 3, 4, 5] as const

/** Position and outward direction of every sticker. */
export const STICKERS = AXIS_FACES.flatMap(({ n, at }, face) =>
  Array.from({ length: 9 }, (_, i) => ({ face, n, p: at(Math.floor(i / 3), i % 3) })),
)

const key = (p: Vector, n: Vector) => `${p}|${n}`
const INDEX = new Map(STICKERS.map((s, i) => [key(s.p, s.n), i]))
const stickerAt = (p: Vector, n: Vector) => INDEX.get(key(p, n))!

export interface Turn {
  axis: Axis
  /** Which slices turn */
  layers: readonly [number, ...number[]]
  /** Quarter turns around the positive axis (right-hand rule) */
  turns: number
}

const slice = (axis: Axis, layer: number, turns: number): Turn => ({ axis, layers: [layer], turns })
const whole = (axis: Axis, turns: number): Turn => ({ axis, layers: [-1, 0, 1], turns })
const BASE = {
  R: slice(0, 1, -1),
  M: slice(0, 0, 1),
  L: slice(0, -1, 1),
  U: slice(1, 1, -1),
  E: slice(1, 0, 1),
  D: slice(1, -1, 1),
  F: slice(2, 1, -1),
  S: slice(2, 0, -1),
  B: slice(2, -1, 1),
  x: whole(0, -1),
  y: whole(1, -1),
  z: whole(2, -1),
}

type Base = keyof typeof BASE
/** The moves that the app shows. Turning the cube upside down is the only double one. */
export type Move = Base | `${Base}'` | 'x2'
/** All moves that can be written down */
type Notation = Move | `${Base}2`

export const MOVES = Object.fromEntries(
  Object.entries(BASE).flatMap(([name, m]): [string, Turn][] => [
    [name, m],
    [`${name}'`, { ...m, turns: -m.turns }],
    [`${name}2`, { ...m, turns: m.turns * 2 }],
  ]),
) as Record<Notation, Turn>

export const isWholeTurn = ({ layers }: Turn) => layers.length === 3

function quarter([x, y, z]: Vector, axis: Axis): Vector {
  if (axis === 0) {
    return [x, 0 - z, y]
  }
  if (axis === 1) {
    return [z, y, 0 - x]
  }
  return [0 - y, x, z]
}
// 0 - v never gives -0, which would break the keys above.
function rotate(v: Vector, axis: Axis, turns: number) {
  for (let i = ((turns % 4) + 4) % 4; i > 0; i--) {
    v = quarter(v, axis)
  }
  return v
}

/** Where each sticker goes, by the name of the move */
const TARGETS: Record<string, readonly number[]> = {}
for (const [name, { axis, layers, turns }] of Object.entries(MOVES)) {
  TARGETS[name] = STICKERS.map(({ p, n }, i) =>
    layers.includes(p[axis]) ? stickerAt(rotate(p, axis, turns), rotate(n, axis, turns)) : i,
  )
}

export function apply<T>(state: readonly T[], moves: string | readonly Notation[]): readonly T[] {
  for (const move of typeof moves === 'string' ? parse(moves) : moves) {
    const to = TARGETS[move]!
    const next = state.slice()
    for (let i = 0; i < 54; i++) {
      next[to[i]!] = state[i]!
    }
    state = next
  }
  return state
}

type WordsOf<Text extends string> = Text extends `${infer Word} ${infer Rest}` ? Word | WordsOf<Rest> : Text
/** Keeps the words in the type, so the compiler finds a typo in a list of moves. */
export const parse = <Text extends string>(text: Text) => text.split(' ').filter(Boolean) as WordsOf<Text>[]
export const inverse = (move: Move) => (move.endsWith('2') ? move : move.endsWith("'") ? move[0] : `${move}'`) as Move
export const inverseAll = (moves: readonly Move[]) => moves.toReversed().map(inverse)

/** The move that turns one slice by a quarter, as found out by a swipe. */
export function moveFor(axis: Axis, layer: number, turns: number): Move {
  const base = (Object.keys(BASE) as Base[]).find((name) => {
    const { axis: ownAxis, layers } = BASE[name]
    return ownAxis === axis && layers.length === 1 && layers[0] === layer
  })!
  return BASE[base].turns === turns ? base : `${base}'`
}

/** Yellow on top, green in front: the way the users hold the cube. */
export const CENTERS: readonly Color[] = ['y', 'o', 'g', 'w', 'r', 'b']
/**
 * The middles of every cube with white opposite of yellow, held with yellow on top and green in front.
 * The most common cube comes first.
 */
export const ALL_CENTERS: readonly (readonly Color[])[] = [
  CENTERS,
  ['y', 'r', 'g', 'w', 'o', 'b'],
  ['y', 'o', 'g', 'w', 'b', 'r'],
  ['y', 'b', 'g', 'w', 'o', 'r'],
  ['y', 'r', 'g', 'w', 'b', 'o'],
  ['y', 'b', 'g', 'w', 'r', 'o'],
]
export const solvedCube = (centers: readonly Color[]) =>
  centers.flatMap((color) => Array.from({ length: 9 }, () => color))
export const SOLVED: readonly Color[] = solvedCube(CENTERS)
export const COLORS: readonly Color[] = ['y', 'w', 'g', 'o', 'b', 'r']

export const CORNERS: readonly (readonly [number, number, number])[] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
] // prettier-ignore
export const EDGES: readonly (readonly [number, number])[] = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
] // prettier-ignore

export const FACES = [U, R, F, D, L, B]
export const center = <T>(state: readonly T[], face: number) => state[face * 9 + 4]!
/** The color of the side that a sticker is on */
export const homeColor = <T>(state: readonly T[], i: number) => center(state, Math.floor(i / 9))
export const sideOf = <T>(state: readonly T[], face: number) => state.slice(face * 9, face * 9 + 9)
export const isSolved = (state: State) => state.every((c, i) => c === homeColor(state, i))

/** Only the middles have a color, everything else is still open. */
export const blankCube = (centers: readonly Color[]): State =>
  solvedCube(centers).map((c, i) => (i % 9 === 4 ? c : 'x'))
export const BLANK = blankCube(CENTERS)

/**
 * The turn of the whole cube that brings one of the stickers of a piece to the top, the front or the right.
 * These are the sides that the user sees, so it returns null if a sticker is there already.
 */
export function turnToShow(stickers: readonly number[]): Move | null {
  const faces = stickers.map((i) => Math.floor(i / 9))
  if ([U, F, R].some((face) => faces.includes(face))) {
    return null
  }
  // Every other piece has a sticker on the left or at the back.
  return faces.includes(L) ? "y'" : 'y'
}

const ARROWS = new Map<string, { down: number; right: number; turn: Move }>([
  ['ArrowUp', { down: -1, right: 0, turn: "x'" }],
  ['ArrowDown', { down: 1, right: 0, turn: 'x' }],
  ['ArrowLeft', { down: 0, right: -1, turn: "y'" }],
  ['ArrowRight', { down: 0, right: 1, turn: 'y' }],
])

/**
 * Where an arrow key leads from a sticker of the front side, without stopping at the middle.
 * Past the edge, the whole cube turns so that the next side comes to the front.
 * Returns null for any other key.
 */
export function followArrow(sticker: number, arrow: string) {
  const way = ARROWS.get(arrow)
  if (!way) {
    return null
  }
  const { down, right, turn } = way
  const front = F * 9
  let row = Math.floor((sticker - front) / 3) + down
  let column = ((sticker - front) % 3) + right
  if (row === 1 && column === 1) {
    row += down
    column += right
  }
  const isPastEdge = row < 0 || row > 2 || column < 0 || column > 2
  return {
    sticker: front + ((row + 3) % 3) * 3 + ((column + 3) % 3),
    turn: isPastEdge ? turn : null,
  }
}

export const colorsOf = <T>(state: readonly T[], slot: Slot) => slot.map((i) => state[i]!)
export const sameColors = (a: Iterable<string>, b: Iterable<string>) =>
  [...a].toSorted().join('') === [...b].toSorted().join('')

/** The stickers of the piece with exactly these colors, or an empty list. */
export function findPiece(state: State, colors: Piece): Slot {
  const slots: readonly Slot[] = colors.length === 2 ? EDGES : CORNERS
  return slots.find((slot) => sameColors(colorsOf(state, slot), colors)) ?? []
}

/** All colors of the given stickers sit on the side of that color. */
export const slotDone = (state: State, slot: Slot) => slot.every((i) => state[i] === homeColor(state, i))

export function scramble(length = 22, random = Math.random) {
  const faces = ['U', 'R', 'F', 'D', 'L', 'B'] as const
  const moves: Move[] = []
  while (moves.length < length) {
    const face = faces[Math.floor(random() * 6)]!
    if (moves.at(-1)?.[0] === face) {
      continue
    }
    // Not twice the same pair of opposite sides either, like R L R.
    if (moves.at(-2)?.[0] === face && MOVES[moves.at(-1)!].axis === MOVES[face].axis) {
      continue
    }
    moves.push(random() < 0.5 ? face : `${face}'`)
  }
  return moves
}

const oddPermutation = (perm: readonly number[]) => {
  let odd = false
  for (let i = 0; i < perm.length; i++) {
    for (let j = 0; j < i; j++) {
      if (perm[j]! > perm[i]!) {
        odd = !odd
      }
    }
  }
  return odd
}

// Every piece as the sides it belongs to, for example '012' for the corner of U, R and F
const namesOf = (slots: readonly Slot[]) => slots.map((slot) => slot.map((i) => Math.floor(i / 9)).join(''))
const CORNER_NAMES = namesOf(CORNERS)
const EDGE_NAMES = namesOf(EDGES)

const homeFaces = (state: State) => new Map(FACES.map((face) => [center(state, face), face]))

/**
 * Which piece sits in a slot, and how far it is twisted.
 * The piece is -1 if no cube has a piece like this.
 */
function readPiece(state: State, slot: Slot, names: readonly string[], home: ReadonlyMap<Sticker, number>) {
  const name = slot.map((i) => home.get(state[i]!)).join('')
  const turned = slot.map((_, t) => name.slice(t) + name.slice(0, t))
  const twisted = turned.findIndex((text) => names.includes(text))
  return { piece: names.indexOf(turned[twisted] ?? ''), twisted }
}

/**
 * Which piece sits in which slot, and how far all of them are twisted.
 * Null if a piece is missing.
 */
function readPieces(state: State, slots: readonly Slot[], names: readonly string[]) {
  const home = homeFaces(state)
  const pieces: number[] = []
  let twist = 0
  for (const slot of slots) {
    const { piece, twisted } = readPiece(state, slot, names, home)
    if (piece < 0 || pieces.includes(piece)) {
      return null
    }
    pieces.push(piece)
    twist += twisted
  }
  return { pieces, twist }
}
type Pieces = NonNullable<ReturnType<typeof readPieces>>

const readCorners = (state: State) => readPieces(state, CORNERS, CORNER_NAMES)
const readEdges = (state: State) => readPieces(state, EDGES, EDGE_NAMES)
const areCornersTwisted = ({ twist }: Pieces) => twist % 3 !== 0
const areEdgesFlipped = ({ twist }: Pieces) => twist % 2 !== 0
const canBeSolved = (corners: Pieces, edges: Pieces) =>
  !areCornersTwisted(corners) &&
  !areEdgesFlipped(edges) &&
  oddPermutation(corners.pieces) === oddPermutation(edges.pieces)

/** The slots with pieces that no cube has, and with all copies of a piece that is there more than once */
function findImpossible(state: State, slots: readonly Slot[], names: readonly string[]) {
  const home = homeFaces(state)
  const pieces = slots.map((slot) => readPiece(state, slot, names, home).piece)
  return slots.filter((_, i) => pieces[i]! < 0 || pieces.indexOf(pieces[i]!) !== pieces.lastIndexOf(pieces[i]!))
}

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
function findTwisted(state: State, corners: Pieces, edges: Pieces): Slot {
  const edge = areEdgesFlipped(edges) ? findOnlyOff(state, EDGES) : []
  return edge.length || !areCornersTwisted(corners) ? edge : findOnlyOff(state, CORNERS)
}

/** Why no real cube can look like this */
export type Problem =
  | { kind: 'empty' }
  | { kind: 'count'; color: Color; count: number }
  /** The stickers of all pieces that cannot be there */
  | { kind: 'piece'; stickers: readonly number[] }
  /** The stickers of the twisted piece, or none if it is not clear which one it is */
  | { kind: 'twist'; stickers: readonly number[] }

/**
 * Whether the pieces make a real cube.
 * Expects nine stickers of every color.
 */
export function isRealCube(state: State) {
  const corners = readCorners(state)
  if (!corners) {
    return false
  }
  const edges = readEdges(state)
  return edges !== null && canBeSolved(corners, edges)
}

function findWrongPieces(state: State): Problem | null {
  const corners = readCorners(state)
  const edges = readEdges(state)
  if (!corners || !edges) {
    const slots = [...findImpossible(state, CORNERS, CORNER_NAMES), ...findImpossible(state, EDGES, EDGE_NAMES)]
    return { kind: 'piece', stickers: slots.flat() }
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
