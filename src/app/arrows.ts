// The arrows that show the next move on the cube: their shapes, and where each one goes.

import { DISTANCE, multiply, pictureScale, turn3 } from './viewpoint.ts'
import type { Matrix, Point } from './viewpoint.ts'
import { isWholeTurn } from './cube.ts'
import type { Turn } from './cube.ts'

/**
 * The triangles of an arrow.
 * grow: how much bigger it gets, for the outline
 */
type Shape = (grow: number) => Float32Array<ArrayBuffer>

type Vertex = readonly number[]
const triangle = (a: Vertex, b: Vertex, c: Vertex) => [...a, ...b, ...c]
export const quad = (a: Vertex, b: Vertex, c: Vertex, d: Vertex) => [...triangle(a, b, c), ...triangle(a, c, d)]

/** How much more the head grows than the shaft, so that the outline also shows around its slanted sides */
const HEAD_GROWTH = 1.7

/**
 * An arrow along x.
 * width, head: half the width of the shaft and of the head
 */
const straightArrow =
  (arrow: { start: number; neck: number; tip: number; width: number; head: number; headGrowth: number }): Shape =>
  (grow) => {
    const [start, neck, tip] = [arrow.start - grow, arrow.neck - grow, arrow.tip + grow * HEAD_GROWTH]
    const width = arrow.width + grow
    const head = arrow.head + grow * arrow.headGrowth
    return new Float32Array([
      ...quad([start, -width], [arrow.neck, -width], [arrow.neck, width], [start, width]),
      ...triangle([neck, -head], [tip, 0], [neck, head]),
    ])
  }

/**
 * A curved shaft, made of straight pieces.
 * edge: the point on one of its two edges, for an angle and a side
 */
function curvedShaft(from: number, to: number, count: number, edge: (angle: number, side: 1 | -1) => Point) {
  return Array.from({ length: count }, (_, i) => {
    const a = from + ((to - from) * i) / count
    const b = from + ((to - from) * (i + 1)) / count
    return quad(edge(a, -1), edge(a, 1), edge(b, 1), edge(b, -1))
  }).flat()
}

const onCircle = (angle: number, radius: number): Point => [Math.cos(angle) * radius, Math.sin(angle) * radius]

/** An arrow running counterclockwise around the middle. */
const roundArrow: Shape = (grow) => {
  const from = Math.PI * 0.05 - grow
  const to = Math.PI * 1.5
  const head = 0.42 + grow * HEAD_GROWTH
  return new Float32Array([
    ...curvedShaft(from, to, 40, (angle, side) => onCircle(angle, 1 + side * (0.17 + grow))),
    ...triangle(
      onCircle(to - grow, 1 - head),
      onCircle(to - grow, 1 + head),
      onCircle(to + 0.72 + grow * HEAD_GROWTH, 1.08),
    ),
  ])
}

/** An arrow over the top of the cube, running counterclockwise. */
const archedArrow: Shape = (grow) => {
  const radius = 2.35
  const from = Math.PI * 0.22 - grow / radius
  const to = Math.PI * 0.68
  const head = 0.29 + grow * 1.2
  const neck = to - grow / radius
  return new Float32Array([
    ...curvedShaft(from, to, 24, (angle, side) => onCircle(angle, radius + side * (0.13 + grow))),
    ...triangle(
      onCircle(neck, radius - head),
      onCircle(neck, radius + head),
      onCircle(to + (0.55 + grow * HEAD_GROWTH) / radius, radius),
    ),
  ])
}

/** Half the width and half the height of the ring that ringArrow follows */
const RING = { x: 2.2, y: 0.75 }

/**
 * An arrow that runs to the right along the front half of a ring around the cube, seen from above.
 * It is wider in the middle, which is closer to the viewer.
 */
const ringArrow: Shape = (grow) => {
  const [from, to] = [Math.PI * 1.02, Math.PI * 1.8]
  const at = (angle: number, off: number): Point => {
    const [x, y] = [Math.cos(angle) * RING.x, Math.sin(angle) * RING.y]
    const [nx, ny] = [Math.cos(angle) / RING.x, Math.sin(angle) / RING.y]
    const length = Math.hypot(nx, ny)
    return [x + (nx / length) * off, y + (ny / length) * off]
  }
  const width = (angle: number) => 0.08 + 0.1 * -Math.sin(angle) + grow
  const [x, y] = at(to, 0)
  const [outX, outY] = at(to, 1)
  const [nx, ny] = [outX - x, outY - y]
  const [neckX, neckY] = [x + ny * grow, y - nx * grow]
  const head = 0.36 + grow * HEAD_GROWTH
  const tip = 0.62 + grow * HEAD_GROWTH
  return new Float32Array([
    ...curvedShaft(from - grow / RING.y, to, 32, (angle, side) => at(angle, side * width(angle))),
    ...triangle(
      [neckX - nx * head, neckY - ny * head],
      [neckX + nx * head, neckY + ny * head],
      [x - ny * tip, y + nx * tip],
    ),
  ])
}

export const ARROWS = {
  straight: straightArrow({ start: -1.2, neck: 0.5, tip: 1.2, width: 0.17, head: 0.42, headGrowth: HEAD_GROWTH }),
  round: roundArrow,
  /** Slim, so that it fits between the cube and the edge of the picture */
  long: straightArrow({ start: -1.5, neck: 0.95, tip: 1.5, width: 0.13, head: 0.29, headGrowth: 1.2 }),
  ring: ringArrow,
  arched: archedArrow,
} satisfies Record<string, Shape>
export type ArrowShape = keyof typeof ARROWS

interface Placement {
  shape: ArrowShape
  matrix: Matrix
}

/** Half the width of the long arrow with its outline, and a small gap to the edge of the picture */
const ARROW_ROOM = 0.45

/**
 * The arrow that turns the whole cube reaches beyond it, and does not move with the camera.
 * A turn to the side runs around the front, because an arrow above the cube could also mean its back.
 */
function wholePlacement({ axis, turns }: Turn, slide: number, canvas: HTMLCanvasElement): Placement {
  const edge = pictureScale(canvas)
  const dir = Math.sign(turns)
  const s = slide * dir
  if (axis === 0) {
    const x = Math.min(2.75, edge.x * DISTANCE - ARROW_ROOM)
    return { shape: 'long', matrix: [0, -dir, 0, 0, dir, 0, 0, 0, 0, 0, 1, 0, x, 0.2 - s, -DISTANCE, 1] }
  }
  if (axis === 1) {
    return { shape: 'ring', matrix: [dir, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, s, 0.3, -DISTANCE, 1] }
  }
  const flip = [dir, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -DISTANCE, 1]
  return { shape: 'arched', matrix: multiply(flip, turn3(2, slide / 2)) }
}

/** The arrow that turns one layer lies on the front of it, or on the top for the layers behind. */
function layerPlacement({ axis, layers, turns }: Turn, slide: number): Placement {
  const [layer] = layers
  const dir = Math.sign(turns)
  const near = 1.62
  const s = slide * dir
  if (axis === 0) {
    return { shape: 'straight', matrix: [0, -dir, 0, 0, dir, 0, 0, 0, 0, 0, 1, 0, layer, -s, near, 1] }
  }
  if (axis === 1) {
    return { shape: 'straight', matrix: [dir, 0, 0, 0, 0, dir, 0, 0, 0, 0, 1, 0, s, layer, near, 1] }
  }
  if (layer === 1) {
    const turned = turn3(2, slide * dir)
    const flip = [1, 0, 0, 0, 0, dir, 0, 0, 0, 0, 1, 0, 0, 0, near, 1]
    return { shape: 'round', matrix: multiply(turned, flip) }
  }
  return { shape: 'straight', matrix: [-dir, 0, 0, 0, 0, 0, dir, 0, 0, 1, 0, 0, -s, near, layer, 1] }
}

/**
 * The arrow for a move.
 * slide: how far it has moved in its direction
 */
export function placeArrow(turn: Turn, slide: number, view: Matrix, canvas: HTMLCanvasElement): Placement {
  if (isWholeTurn(turn)) {
    return wholePlacement(turn, slide, canvas)
  }
  const { shape, matrix } = layerPlacement(turn, slide)
  return { shape, matrix: multiply(view, matrix) }
}
