// Small building blocks of the page.

import { AXES, COLORS, MOVES, STICKERS, findPiece, isWholeTurn, vector } from './cube.ts'
import type { Move, Piece, State, Turn, Vector } from './cube.ts'
import { readOut, speak } from './speech.ts'
import { MOVE_TEXTS } from './texts.ts'

/** Whether the user's device asks for less movement */
export const calm = matchMedia('(prefers-reduced-motion: reduce)')

const SVG = 'http://www.w3.org/2000/svg'

/** False and undefined add nothing, so a condition can stand right in front of a child or a value. */
export type Child = Node | string | false | undefined | Child[]
type Value = string | number | boolean | undefined
type Listener = () => void
/** Attributes, and listeners with names like "onclick" */
interface Props {
  [listener: `on${string}`]: Listener
  [attribute: string]: Value | Listener
}

function append(node: Element, children: Child[]) {
  for (const child of children) {
    if (Array.isArray(child)) {
      append(node, child)
    } else if (child !== undefined && child !== false) {
      node.append(child)
    }
  }
}

function fill<T extends Element>(node: T, props: Props, children: Child[]) {
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') {
      node.addEventListener(name.slice(2), value)
    } else if (value !== false && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value))
    }
  }
  append(node, children)
  return node
}
export const el = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, props: Props, ...children: Child[]) =>
  fill(document.createElement(tag), props, children)
const svg = <Tag extends keyof SVGElementTagNameMap>(tag: Tag, props: Props, ...children: Child[]) =>
  fill(document.createElementNS(SVG, tag), props, children)

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  speaker: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  mix: 'M3 7h3.5c5 0 6 10 11 10H21M18 14l3 3-3 3M3 17h3.5c1.8 0 3-1.2 4-2.8M13.5 9.8c1-1.6 2.2-2.8 4-2.8H21M18 4l3 3-3 3',
  bulb: 'M9 18h6M10 21h4M8.5 15c-2-1.4-3-3.3-3-5.4a6.5 6.5 0 0 1 13 0c0 2.1-1 4-3 5.4z',
  flip: 'M7 20V5M3.5 8.5L7 5l3.5 3.5M17 4v15M13.5 15.5L17 19l3.5-3.5',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
  brush: 'M20 4L10.5 13.5M9 13c-2.5 0-4 1.5-4 4 0 1.5-1 2.5-2 3 3.5 1 8.5.5 8.5-4A3 3 0 0 0 9 13z',
  check: 'M5 12.5l4.5 4.5L19 7',
  again: 'M4.5 12a7.5 7.5 0 1 0 2.5-5.6M4.5 4v4.5H9',
  turn: 'M19.5 12a7.5 7.5 0 1 1-2.5-5.6M19.5 3.5V8H15',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  question: 'M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.300M12 18.500h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5h.01',
  print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  gear: 'M10.5 3h3l.5 2.4 1.7 1 2.3-.8 1.5 2.6-1.8 1.6v4.4l1.8 1.6-1.5 2.6-2.3-.8-1.7 1-.5 2.4h-3l-.5-2.4-1.7-1-2.3.8-1.5-2.6 1.8-1.6V9.8L4.5 8.2 6 5.6l2.3.8 1.7-1zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
}
export type IconName = keyof typeof ICONS
export const icon = (name: IconName) =>
  svg('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }))

export const star = (won: boolean, smiles: boolean) =>
  svg(
    'svg',
    {
      class: won ? 'star won' : 'star',
      viewBox: '0 0 24 24',
      role: 'img',
      'aria-label': smiles ? 'ohne Tipp geschafft' : won ? 'geschafft' : 'noch offen',
    },
    svg('path', { d: 'M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4-5.7-3.1-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z' }),
    smiles && svg('path', { class: 'smile', d: 'M9.6 11.4h.01M14.4 11.4h.01M9.2 14.2q2.8 2.8 5.6 0' }),
  )

type Kind = 'plain' | 'quiet' | 'main' | 'main call'

export function button(
  text: string,
  onclick: () => void,
  { kind = 'plain', iconName, disabled }: { kind?: Kind; iconName?: IconName; disabled?: boolean } = {},
) {
  return el(
    'button',
    { type: 'button', class: `button ${kind}`, onclick, disabled },
    iconName && icon(iconName),
    el('span', {}, text),
  )
}

/** A link that looks like a button */
export function linkButton(
  text: string,
  href: string,
  { kind = 'plain', iconName, ...props }: { kind?: Kind; iconName?: IconName; target?: string; rel?: string } = {},
) {
  return el('a', { href, class: `button ${kind}`, ...props }, iconName && icon(iconName), el('span', {}, text))
}

/** The rows of buttons: big ones below each other, or small ones around a main one that always stay in sight */
export const buttons = (...children: Child[]) => el('div', { class: 'buttons' }, children)
export const toolbar = (...children: Child[]) => el('div', { class: 'toolbar' }, children)

/** Data-name is for buttons whose label changes, like one with a count. */
const nameOf = (control: HTMLElement) =>
  control.dataset['name'] ?? control.getAttribute('aria-label') ?? control.textContent

/**
 * Draws a part of the page anew without losing the keyboard focus that was in it.
 * The focus goes to the button with the same name, or else to the main one.
 * Without a main one, it goes to the first.
 */
export function keepFocus(part: HTMLElement, draw: () => void) {
  const focused = document.activeElement
  const hadFocus = part.contains(focused)
  draw()
  if (!hadFocus || !(focused instanceof HTMLElement) || focused.isConnected) {
    return
  }
  const choices = [...part.querySelectorAll<HTMLButtonElement>('button:enabled')]
  const next =
    choices.find((choice) => nameOf(choice) === nameOf(focused)) ??
    choices.find((choice) => choice.classList.contains('main')) ??
    choices[0]
  next?.focus({ preventScroll: true })
}

/** Moves the keyboard focus to the main button, but only if it is already in this part of the page. */
export function focusMain(part: HTMLElement) {
  if (part.contains(document.activeElement)) {
    part.querySelector<HTMLElement>('.main')!.focus({ preventScroll: true })
  }
}

/**
 * The mouse says one text, or several after each other.
 * Each of them has its own recording.
 * What is new is read out right away, unless the settings say otherwise.
 * Calls onRead whenever the mouse has read to the end.
 */
export function speech(said: string | string[], onRead?: () => void) {
  const texts = [said].flat()
  readOut(texts, onRead)
  return el(
    'div',
    { class: 'speech' },
    el('img', { src: 'mouse.svg', alt: '', class: 'speaker' }),
    el(
      'div',
      { class: 'bubble' },
      el('p', {}, texts.join(' ')),
      el(
        'button',
        { type: 'button', class: 'aloud', 'aria-label': 'Vorlesen', onclick: () => speak(texts, onRead) },
        icon('speaker'),
      ),
    ),
  )
}

/* Little pictures of moves */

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

/** A small still cube, seen from the top, the front and the right, with a frame around the stickers of one piece */
export function cubePicture(state: State, piece: Piece = []) {
  const framed = findPiece(state, piece)
  const visible = STICKERS.flatMap(({ n }, i) => (Math.max(...n) > 0 ? i : []))
  const sticker = (i: number, kind: string) =>
    svg('polygon', { class: `${kind} ${state[i]}`, points: stickerCorners(STICKERS[i]!) })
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

export function confetti() {
  if (calm.matches) {
    return
  }
  const pieces = Array.from({ length: 70 }, (_, i) => {
    const piece = el('i', { class: COLORS[i % COLORS.length]! })
    piece.style.left = `${Math.random() * 100}%`
    piece.style.animationDelay = `${Math.random() * 0.8}s`
    piece.style.animationDuration = `${2 + Math.random() * 1.6}s`
    return piece
  })
  const rain = el('div', { class: 'confetti', 'aria-hidden': 'true' }, pieces)
  document.body.append(rain)
  setTimeout(() => rain.remove(), 4600)
}
