// Little still pictures: of moves, of the cube, and of its yellow roof.

import { AXES, MOVES, STICKERS, findPiece, isWholeTurn, recolor, vector } from './cube.ts'
import type { Color, Move, Piece, State, Turn, Vector } from './cube.ts'
import { MOVE_TEXTS } from './texts.ts'
import { el, svg } from './ui.ts'

const ARROW = 'M-19 -3.5H6V-10L20 0L6 10V3.5H-19Z'
const SLIM_ARROW = 'M-20 -3H8V-7.2L21 0L8 7.2V3H-20Z'

function straightArrow({ axis, layers, turns }: Turn) {
  const [layer] = layers
  const places = [
    [layer * 15, 0, turns > 0 ? 90 : -90],
    [0, layer * -15, turns > 0 ? 0 : 180],
    [0, layer * 15, turns > 0 ? 180 : 0],
  ] as const
  const [x, y, angle] = places[axis]
  return svg('path', { class: 'arrow', d: ARROW, transform: `translate(${24 + x} ${24 + y}) rotate(${angle})` })
}

const roundArrow = ({ turns }: Turn) =>
  svg(
    'g',
    { transform: turns > 0 ? 'translate(48 0) scale(-1 1)' : '' },
    svg('path', { class: 'round', d: 'M10 24A14 14 0 0 1 38 25' }),
    svg('path', { class: 'arrow', d: 'M28.6 22.7L35.8 39.8L47.4 25.3Z' }),
  )

/** The arrow that turns the whole cube stands next to it, or runs around its front for a turn to the side. */
function wholeArrow({ axis, turns }: Turn) {
  if (axis === 0) {
    return svg('path', {
      class: 'arrow',
      d: SLIM_ARROW,
      transform: `translate(40.5 24) rotate(${turns > 0 ? 90 : -90})`,
    })
  }
  if (axis === 1) {
    return svg(
      'g',
      { transform: turns > 0 ? '' : 'translate(48 0) scale(-1 1)' },
      svg('path', { class: 'round', d: 'M4 20C8 35 28 37 38 28' }),
      svg('path', { class: 'arrow', d: 'M46 18L43 32L33 23Z' }),
    )
  }
  return svg(
    'g',
    { transform: turns > 0 ? 'translate(48 0) scale(-1 1)' : '' },
    svg('path', { class: 'round', d: 'M4.3 24.5A20 20 0 0 1 40.4 16.5' }),
    svg('path', { class: 'arrow', d: 'M46 12.5L45.5 24L34.5 20.5Z' }),
  )
}

/** Leaves room for the arrow at the right, around the front, or around the top. */
const SMALLER = ['translate(0 7) scale(0.7)', 'translate(9 5) scale(0.62)', 'translate(9 17) scale(0.62)'] as const

export function movePicture(move: Move) {
  const { axis, layers } = MOVES[move]
  const whole = isWholeTurn(MOVES[move])
  const isRound = axis === 2 && layers.includes(1)
  const cells: SVGElement[] = []
  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      // The third axis shows the cube from above, with the back row on top.
      const layer = ([col, -row, row] as const)[axis]
      const moves = isRound || layers.includes(layer)
      cells.push(
        svg('rect', {
          x: 24 + col * 15 - 7,
          y: 24 + row * 15 - 7,
          width: 14,
          height: 14,
          rx: 3,
          class: moves ? 'cell on' : 'cell',
        }),
      )
    }
  }
  const arrowOnLayer = isRound ? roundArrow : straightArrow
  const arrow = whole ? wholeArrow(MOVES[move]) : arrowOnLayer(MOVES[move])
  return svg(
    'svg',
    { class: 'move', viewBox: '0 0 48 48', role: 'img', 'aria-label': MOVE_TEXTS[move] },
    svg('g', { transform: whole ? SMALLER[axis] : '' }, cells),
    arrow,
  )
}

const ONE_ROW = 6

/** The class of each move of a trick: a move that is a part of its own stands apart from the others. */
export const partClassesOf = (parts: readonly (readonly Move[])[]) =>
  parts.flatMap((part) => part.map(() => (parts.length > 1 && part.length === 1 ? 'alone' : '')))

/**
 * A row of moves.
 * classOf: the class for each of them, by its place in the row
 */
export function strip(moves: readonly Move[], classOf: (index: number) => string) {
  const row = el(
    'ol',
    { class: 'strip' },
    moves.map((move, i) => el('li', { class: classOf(i) }, movePicture(move))),
  )
  row.style.setProperty('--per-row', String(moves.length > ONE_ROW ? Math.ceil(moves.length / 2) : moves.length))
  return row
}

/**
 * The pictures of a series of moves, and the words for the one that comes next.
 * A trick that is done several times in a row is shown one round at a time.
 * parts: the moves of one round, divided into parts
 */
export function moveStrip(moves: readonly Move[], index: number, parts: readonly (readonly Move[])[] = [moves]) {
  const round = parts.flat().length
  const partClasses = partClassesOf(parts)
  const count = Math.floor(moves.length / round)
  const current = Math.min(Math.floor(index / round), count - 1)
  const from = current * round
  const shown = count > 1 ? moves.slice(from, from + round) : moves
  const next = moves[index]
  const state = (i: number) => (i < index ? 'done' : i === index ? 'now' : '')
  return el(
    'div',
    { class: 'moves', 'data-testid': 'moves' },
    count > 1 && el('p', { class: 'round-count' }, `Runde ${current + 1} von ${count}`),
    strip(shown, (i) => `${state(from + i)} ${partClasses[i] ?? ''}`),
    el('p', { class: 'move-words' }, next ? MOVE_TEXTS[next] : 'Geschafft!'),
  )
}

/** Where a point of the cube is in the picture, seen from the same side as the cube on the stage */
const flatten = ([x, y, z]: Vector) => [0.87 * x - 0.5 * z, 0.24 * x - 0.88 * y + 0.42 * z]

/** The corners of the square around a sticker, in the format of the attribute "points" */
function stickerCorners({ p, n }: { p: Vector; n: Vector }) {
  const across = AXES.find((axis) => !n[axis])
  const square = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ] as const
  const corners = square.map(([a, b]) => vector((axis) => p[axis] + (n[axis] ? n[axis] / 2 : axis === across ? a : b)))
  return corners.map(flatten).join()
}

/**
 * A small still cube, seen from the top, the front and the right, with a frame around the stickers of one piece.
 * centers: the middles whose colors the picture shows
 */
export function cubePicture(state: State, centers: readonly Color[], piece: Piece = []) {
  const painted = recolor(state, centers)
  const framed = findPiece(state, piece)
  const visible = STICKERS.flatMap(({ n }, i) => (Math.max(...n) > 0 ? i : []))
  const sticker = (i: number, kind: string) =>
    svg('polygon', { class: `${kind} ${painted[i]}`, points: stickerCorners(STICKERS[i]!) })
  return svg(
    'svg',
    { class: 'cube-picture', viewBox: '-2.2 -2.45 4.4 4.9', 'aria-hidden': 'true', 'data-testid': 'cube-picture' },
    visible.map((i) => sticker(i, 'sticker')),
    // On top, so that no neighbor covers the frame
    visible.filter((i) => framed.includes(i)).map((i) => sticker(i, 'sticker framed')),
  )
}

/** The yellow roof from above, with only the given cells in yellow */
function roofPicture(cells: number[], text: string) {
  const squares = Array.from({ length: 9 }, (_, i) =>
    svg('rect', {
      x: 3 + (i % 3) * 14.5,
      y: 3 + Math.floor(i / 3) * 14.5,
      width: 13,
      height: 13,
      rx: 3,
      class: cells.includes(i) ? 'cell yellow' : 'cell',
    }),
  )
  return el(
    'figure',
    {},
    svg('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' }, squares),
    el('figcaption', {}, text),
  )
}

export const roofPictures = (pictures: { cells: number[]; text: string }[]) =>
  el(
    'div',
    { class: 'pictures' },
    pictures.map(({ cells, text }) => roofPicture(cells, text)),
  )

/**
 * On small screens the pictures can be below the edge.
 * Once the user turns, they matter more than the text.
 */
export const showMoves = (panel: HTMLElement) => panel.querySelector('.moves')?.scrollIntoView({ block: 'end' })
