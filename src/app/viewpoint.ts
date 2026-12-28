// Where the user looks at the cube from, and the math that brings it onto the page.

import { vector } from './cube.ts'
import type { Axis, Vector } from './cube.ts'

/** From where the user looks at the cube, in radians */
export interface Camera {
  yaw: number
  pitch: number
}

export type Point = readonly [x: number, y: number]
/** Four columns, one after the other */
export type Matrix = Float32Array | number[]
/** From the eye to the middle of the cube */
export const DISTANCE = 11
/** The room around the middle that has to fit into the picture */
const RADIUS = 2.72

export const multiply = (a: Matrix, b: Matrix, out = new Float32Array(16)) => {
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!
    }
  }
  return out
}
export const move3 = ([x, y, z]: Vector) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]
export const turn3 = (axis: Axis, angle: number) => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  if (axis === 0) {
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
  }
  if (axis === 1) {
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]
  }
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}

export const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** Half size of the picture at distance 1, so the cube just fits */
export function pictureScale({ clientWidth: w, clientHeight: h }: HTMLCanvasElement) {
  const fit = RADIUS / Math.sqrt(DISTANCE ** 2 - RADIUS ** 2)
  const small = Math.min(w, h) || 1
  return { x: (fit * w) / small, y: (fit * h) / small }
}

export function projectionMatrix(canvas: HTMLCanvasElement) {
  const { x, y } = pictureScale(canvas)
  const near = 5
  const far = 20
  return new Float32Array([
    1 / x, 0, 0, 0,
    0, 1 / y, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ]) // prettier-ignore
}

export const viewMatrix = ({ yaw, pitch }: Camera) =>
  multiply(move3([0, 0, -DISTANCE]), multiply(turn3(0, pitch), turn3(1, yaw)))

/** Where a spot of the cube shows up on the canvas, in pixels. */
export function project(canvas: HTMLCanvasElement, spot: Vector, camera: Camera): Point {
  const m = viewMatrix(camera)
  const [a, b, c] = vector((r) => m[r]! * spot[0] + m[4 + r]! * spot[1] + m[8 + r]! * spot[2] + m[12 + r]!)
  const { x, y } = pictureScale(canvas)
  return [((a / -c / x + 1) / 2) * canvas.clientWidth, ((1 - b / -c / y) / 2) * canvas.clientHeight]
}

/** Whether the user sees the side that points this way, and not just a sliver of it */
export const isInSight = ([x, y, z]: Vector, { yaw, pitch }: Camera) =>
  Math.cos(pitch) * (z * Math.cos(yaw) - x * Math.sin(yaw)) + y * Math.sin(pitch) > 0.25
