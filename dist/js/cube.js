// The cube as 54 stickers, in the order U R F D L B, each face row by row.
// x points right, y up, z towards the viewer.
// The middle stickers move too, so the state also knows how the cube is held.

const AXIS_FACES = [
  { n: [0, 1, 0], at: (r, c) => [c - 1, 1, r - 1] },
  { n: [1, 0, 0], at: (r, c) => [1, 1 - r, 1 - c] },
  { n: [0, 0, 1], at: (r, c) => [c - 1, 1 - r, 1] },
  { n: [0, -1, 0], at: (r, c) => [c - 1, -1, 1 - r] },
  { n: [-1, 0, 0], at: (r, c) => [-1, 1 - r, c - 1] },
  { n: [0, 0, -1], at: (r, c) => [1 - c, 1 - r, -1] },
]

export const [U, R, F, D, L, B] = [0, 1, 2, 3, 4, 5]

/** Position and outward direction of every sticker. */
export const STICKERS = AXIS_FACES.flatMap(({ n, at }, face) =>
  Array.from({ length: 9 }, (_, i) => ({ face, n, p: at(Math.floor(i / 3), i % 3) })),
)

const key = (p, n) => `${p}|${n}`
const INDEX = new Map(STICKERS.map((s, i) => [key(s.p, s.n), i]))
const stickerAt = (p, n) => INDEX.get(key(p, n))

// layers: which slices turn.
// turns: quarter turns around the positive axis (right-hand rule).
const slice = (axis, layer, turns) => ({ axis, layers: [layer], turns })
const whole = (axis, turns) => ({ axis, layers: [-1, 0, 1], turns })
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

export const MOVES = {}
for (const [name, m] of Object.entries(BASE)) {
  MOVES[name] = m
  MOVES[`${name}'`] = { ...m, turns: -m.turns }
  MOVES[`${name}2`] = { ...m, turns: m.turns * 2 }
}

export const isWholeTurn = ({ layers }) => layers.length === 3

function quarter([x, y, z], axis) {
  if (axis === 0) {
    return [x, 0 - z, y]
  }
  if (axis === 1) {
    return [z, y, 0 - x]
  }
  return [0 - y, x, z]
}
// 0 - v never gives -0, which would break the keys above.
function rotate(v, axis, turns) {
  for (let i = ((turns % 4) + 4) % 4; i > 0; i--) {
    v = quarter(v, axis)
  }
  return v
}

const TARGETS = {}
for (const [name, { axis, layers, turns }] of Object.entries(MOVES)) {
  TARGETS[name] = STICKERS.map(({ p, n }, i) =>
    layers.includes(p[axis]) ? stickerAt(rotate(p, axis, turns), rotate(n, axis, turns)) : i,
  )
}

export function apply(state, moves) {
  for (const move of typeof moves === 'string' ? parse(moves) : moves) {
    const to = TARGETS[move]
    const next = Array.from({ length: 54 })
    for (let i = 0; i < 54; i++) {
      next[to[i]] = state[i]
    }
    state = next
  }
  return state
}

export const parse = (text) => text.split(' ').filter(Boolean)
export const inverse = (move) => (move.endsWith('2') ? move : move.endsWith("'") ? move[0] : `${move}'`)
export const inverseAll = (moves) => moves.toReversed().map(inverse)

/** The move that turns one slice by a quarter, as found out by a swipe. */
export function moveFor(axis, layer, turns) {
  return Object.keys(MOVES).find((name) => {
    const m = MOVES[name]
    return m.axis === axis && m.layers.length === 1 && m.layers[0] === layer && m.turns === turns
  })
}

// Yellow on top, green in front: the way the users hold the cube.
export const SOLVED = [...'yyyyyyyyyooooooooogggggggggwwwwwwwwwrrrrrrrrrbbbbbbbbb']
export const COLORS = [...'ywgobr']

export const CORNERS = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
] // prettier-ignore
export const EDGES = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
] // prettier-ignore

export const FACES = [U, R, F, D, L, B]
export const center = (state, face) => state[face * 9 + 4]
export const CENTERS = FACES.map((face) => center(SOLVED, face))
/** The color of the side that a sticker is on */
export const homeColor = (state, i) => center(state, Math.floor(i / 9))
export const isSolved = (state) => state.every((c, i) => c === homeColor(state, i))

/** Only the middles have a color, everything else is still open. */
export const BLANK = SOLVED.map((c, i) => (i % 9 === 4 ? c : 'x'))

const ARROWS = {
  ArrowUp: { down: -1, right: 0, turn: "x'" },
  ArrowDown: { down: 1, right: 0, turn: 'x' },
  ArrowLeft: { down: 0, right: -1, turn: "y'" },
  ArrowRight: { down: 0, right: 1, turn: 'y' },
}

/**
 * Where an arrow key leads from a sticker of the front side, without stopping at the middle.
 * Past the edge, the whole cube turns so that the next side comes to the front.
 * Returns null for any other key.
 */
export function followArrow(sticker, arrow) {
  if (!Object.hasOwn(ARROWS, arrow)) {
    return null
  }
  const { down, right, turn } = ARROWS[arrow]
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

export const colorsOf = (state, slot) => slot.map((i) => state[i])
export const sameColors = (a, b) => [...a].toSorted().join('') === [...b].toSorted().join('')

/** The stickers of the piece with exactly these colors, or an empty list. */
export function findPiece(state, colors) {
  const slots = colors.length === 2 ? EDGES : CORNERS
  return slots.find((slot) => sameColors(colorsOf(state, slot), colors)) ?? []
}

/** All colors of the given stickers sit on the side of that color. */
export const slotDone = (state, slot) => slot.every((i) => state[i] === homeColor(state, i))

export function scramble(length = 22, random = Math.random) {
  const faces = ['U', 'R', 'F', 'D', 'L', 'B']
  const moves = []
  while (moves.length < length) {
    const face = faces[Math.floor(random() * 6)]
    if (moves.at(-1)?.[0] === face) {
      continue
    }
    // Not twice the same pair of opposite sides either, like R L R.
    if (moves.at(-2)?.[0] === face && MOVES[moves.at(-1)].axis === MOVES[face].axis) {
      continue
    }
    moves.push(face + (random() < 0.5 ? '' : "'"))
  }
  return moves
}

const oddPermutation = (perm) => {
  let odd = false
  for (let i = 0; i < perm.length; i++) {
    for (let j = 0; j < i; j++) {
      if (perm[j] > perm[i]) {
        odd = !odd
      }
    }
  }
  return odd
}

// Every piece as the sides it belongs to, for example '012' for the corner of U, R and F
const namesOf = (slots) => slots.map((slot) => slot.map((i) => Math.floor(i / 9)).join(''))
const CORNER_NAMES = namesOf(CORNERS)
const EDGE_NAMES = namesOf(EDGES)

/**
 * Which piece sits in which slot, and how far all of them are twisted.
 * Null if a piece is missing.
 */
function readPieces(state, slots, names) {
  const home = Object.fromEntries(FACES.map((face) => [center(state, face), face]))
  const pieces = []
  let twist = 0
  for (const slot of slots) {
    const name = slot.map((i) => home[state[i]]).join('')
    const turned = slot.map((_, t) => name.slice(t) + name.slice(0, t))
    const twisted = turned.findIndex((text) => names.includes(text))
    const piece = names.indexOf(turned[twisted])
    if (piece < 0 || pieces.includes(piece)) {
      return null
    }
    pieces.push(piece)
    twist += twisted
  }
  return { pieces, twist }
}

/**
 * Whether the pieces make a real cube.
 * Expects nine stickers of every color.
 */
export function findWrongPieces(state) {
  const corners = readPieces(state, CORNERS, CORNER_NAMES)
  const edges = readPieces(state, EDGES, EDGE_NAMES)
  if (!corners || !edges) {
    return { kind: 'piece' }
  }
  const isTwisted = corners.twist % 3 || edges.twist % 2
  return isTwisted || oddPermutation(corners.pieces) !== oddPermutation(edges.pieces) ? { kind: 'twist' } : null
}

/**
 * Checks whether a real cube can look like this.
 * Returns null if so, otherwise what is wrong: { kind: "empty" | "count" | "piece" | "twist", color?, count? }
 */
export function findProblem(state) {
  if (state.some((c) => !COLORS.includes(c))) {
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
