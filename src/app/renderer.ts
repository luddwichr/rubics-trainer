// Draws the cube with WebGL: 26 small rounded boxes with stickers, and the arrow that shows the next move.

import { AXES, FACES, MOVES, STICKERS, axisOf, isWholeTurn, vector } from './cube.ts'
import type { Axis, Move, State, Sticker, Turn, Vector } from './cube.ts'

/** From where the user looks at the cube, in radians */
export interface Camera {
  yaw: number
  pitch: number
}

/** Slices that are on their way */
export interface Turning {
  axis: Axis
  layers: readonly number[]
  angle: number
}

/** The sticker under a point of the page */
export interface Hit {
  index: number
  /** The exact spot on the cube */
  spot: Vector
  normal: Vector
}

interface Scene extends Camera {
  state: State
  turning: Turning | null
  /** The stickers that glow */
  glow: ReadonlySet<number>
  arrow: Move | null
  time: number
}

type Point = readonly [x: number, y: number]
/** Four columns, one after the other */
type Matrix = Float32Array | number[]
type ArrowShape = 'straight' | 'round' | 'long' | 'ring' | 'arched'
interface Placement {
  shape: ArrowShape
  matrix: Matrix
}
interface Mesh {
  vao: WebGLVertexArrayObject
  count: number
}

const PAINT: Record<Sticker, Vector> = {
  y: [1, 0.8, 0.02],
  w: [0.97, 0.97, 0.95],
  g: [0.05, 0.62, 0.3],
  o: [1, 0.47, 0.04],
  b: [0.05, 0.33, 0.82],
  r: [0.82, 0.08, 0.14],
  x: [0.5, 0.54, 0.62], // not important right now
}
const BODY = [0.09, 0.1, 0.15]
const DISTANCE = 11
const RADIUS = 2.72

const CUBE_VERTEX = `#version 300 es
in vec3 position; in vec3 normal; in vec2 spot; in float side;
uniform mat4 projection; uniform mat4 model;
out vec3 vNormal; out vec3 vPosition; out vec2 vSpot; flat out int vSide;
void main() {
  vec4 p = model * vec4(position, 1.0);
  vPosition = p.xyz; vNormal = mat3(model) * normal; vSpot = spot; vSide = int(side);
  gl_Position = projection * p;
}`

const CUBE_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal; in vec3 vPosition; in vec2 vSpot; flat in int vSide;
uniform vec4 paint[6]; uniform float glow[6]; uniform vec3 body; uniform float pulse;
out vec4 color;
void main() {
  vec2 q = abs(vSpot) - 0.29;
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.125;
  float soft = fwidth(edge);
  float sticker = paint[vSide].a * (1.0 - smoothstep(-soft, soft, edge));
  vec3 base = mix(body, paint[vSide].rgb, sticker);
  vec3 n = normalize(vNormal);
  vec3 toEye = normalize(-vPosition);
  vec3 toLight = normalize(vec3(0.35, 0.85, 0.75));
  float light = 0.84 + 0.22 * max(dot(n, toLight), 0.0);
  float shine = pow(max(dot(n, normalize(toLight + toEye)), 0.0), 42.0) * mix(0.25, 0.2, sticker);
  float rim = pow(1.0 - max(dot(n, toEye), 0.0), 4.0) * 0.12;
  vec3 c = base * light + shine + rim;
  float ring = glow[vSide] * sticker * smoothstep(-0.15, -0.09, edge);
  c = mix(c, mix(vec3(0.1, 0.13, 0.28), vec3(1.0), pulse), ring);
  color = vec4(c, 1.0);
}`

const ARROW_VERTEX = `#version 300 es
in vec2 position;
uniform mat4 projection; uniform mat4 model;
void main() { gl_Position = projection * model * vec4(position, 0.0, 1.0); }`

const ARROW_FRAGMENT = `#version 300 es
precision mediump float;
uniform vec4 tint; out vec4 color;
void main() { color = vec4(tint.rgb * tint.a, tint.a); }`

/* Small matrix helpers, column by column */

const multiply = (a: Matrix, b: Matrix, out = new Float32Array(16)) => {
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!
    }
  }
  return out
}
const move3 = ([x, y, z]: Vector) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]
const turn3 = (axis: Axis, angle: number) => {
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

/* Camera */

/** Half size of the picture at distance 1, so the cube just fits */
function pictureScale({ clientWidth: w, clientHeight: h }: HTMLCanvasElement) {
  const fit = RADIUS / Math.sqrt(DISTANCE ** 2 - RADIUS ** 2)
  const small = Math.min(w, h) || 1
  return { x: (fit * w) / small, y: (fit * h) / small }
}

function projectionMatrix(canvas: HTMLCanvasElement) {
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

const viewMatrix = ({ yaw, pitch }: Camera) =>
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

/* Shapes */

type Vertex = readonly number[]
const quad = (a: Vertex, b: Vertex, c: Vertex, d: Vertex) => [...a, ...b, ...c, ...a, ...c, ...d]

function roundedBox() {
  const half = 0.492
  const radius = 0.1
  const inner = half - radius
  const steps = [-half, -half + radius * 0.35, -inner, inner, half - radius * 0.35, half]
  const data: number[] = []
  FACES.forEach((side) => {
    const { n } = STICKERS[side * 9]!
    const u: Vector = n[1] ? [1, 0, 0] : [0, 1, 0]
    const v = cross(n, u)
    const vertex = (a: number, b: number) => {
      const p = vector((i) => n[i] * half + u[i] * a + v[i] * b)
      const core = vector((i) => Math.min(inner, Math.max(-inner, p[i])))
      const out = vector((i) => p[i] - core[i])
      const length = Math.hypot(...out)
      const normal = vector((i) => out[i] / length)
      return [...vector((i) => core[i] + normal[i] * radius), ...normal, a, b, side]
    }
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const [left, right, bottom, top] = [steps[i]!, steps[i + 1]!, steps[j]!, steps[j + 1]!]
        data.push(...quad(vertex(left, bottom), vertex(right, bottom), vertex(right, top), vertex(left, top)))
      }
    }
  })
  return new Float32Array(data)
}

/**
 * An arrow along x.
 * grow makes it a bit bigger, for the outline.
 */
function straightArrow(grow: number) {
  const w = 0.17 + grow
  const h = 0.42 + grow * 1.7
  return new Float32Array([
    ...quad([-1.2 - grow, -w], [0.5, -w], [0.5, w], [-1.2 - grow, w]),
    0.5 - grow,
    -h,
    1.2 + grow * 1.7,
    0,
    0.5 - grow,
    h,
  ])
}

/** An arrow running counterclockwise around the middle. */
function roundArrow(grow: number) {
  const from = Math.PI * 0.05 - grow
  const to = Math.PI * 1.5
  const at = (angle: number, r: number) => [Math.cos(angle) * r, Math.sin(angle) * r]
  const data: number[] = []
  const count = 40
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / count
    const b = from + ((to - from) * (i + 1)) / count
    data.push(...quad(at(a, 0.83 - grow), at(a, 1.17 + grow), at(b, 1.17 + grow), at(b, 0.83 - grow)))
  }
  data.push(
    ...at(to - grow, 0.58 - grow * 1.7),
    ...at(to - grow, 1.42 + grow * 1.7),
    ...at(to + 0.72 + grow * 1.7, 1.08),
  )
  return new Float32Array(data)
}

/** A long slim arrow along x, which fits between the cube and the edge of the picture. */
function longArrow(grow: number) {
  const w = 0.13 + grow
  const h = 0.29 + grow * 1.2
  return new Float32Array([
    ...quad([-1.5 - grow, -w], [0.95, -w], [0.95, w], [-1.5 - grow, w]),
    0.95 - grow,
    -h,
    1.5 + grow * 1.7,
    0,
    0.95 - grow,
    h,
  ])
}

/** Half the width and half the height of the ring that ringArrow follows */
const RING = { x: 2.2, y: 0.75 }

/**
 * An arrow that runs to the right along the front half of a ring around the cube, seen from above.
 * It is wider in the middle, which is closer to the viewer.
 */
function ringArrow(grow: number) {
  const [from, to] = [Math.PI * 1.02, Math.PI * 1.8]
  const at = (angle: number, off: number): Point => {
    const [x, y] = [Math.cos(angle) * RING.x, Math.sin(angle) * RING.y]
    const [nx, ny] = [Math.cos(angle) / RING.x, Math.sin(angle) / RING.y]
    const length = Math.hypot(nx, ny)
    return [x + (nx / length) * off, y + (ny / length) * off]
  }
  const width = (angle: number) => 0.08 + 0.1 * -Math.sin(angle) + grow
  const start = from - grow / RING.y
  const count = 32
  const data: number[] = []
  for (let i = 0; i < count; i++) {
    const a = start + ((to - start) * i) / count
    const b = start + ((to - start) * (i + 1)) / count
    data.push(...quad(at(a, -width(a)), at(a, width(a)), at(b, width(b)), at(b, -width(b))))
  }
  const h = 0.36 + grow * 1.7
  const [x, y] = at(to, 0)
  const [outX, outY] = at(to, 1)
  const [nx, ny] = [outX - x, outY - y]
  const [bx, by] = [x + ny * grow, y - nx * grow]
  const tip = 0.62 + grow * 1.7
  data.push(bx - nx * h, by - ny * h, bx + nx * h, by + ny * h, x - ny * tip, y + nx * tip)
  return new Float32Array(data)
}

/** An arrow over the top of the cube, running counterclockwise. */
function archedArrow(grow: number) {
  const radius = 2.35
  const from = Math.PI * 0.22 - grow / radius
  const to = Math.PI * 0.68
  const at = (angle: number, r: number) => [Math.cos(angle) * r, Math.sin(angle) * r]
  const w = 0.13 + grow
  const h = 0.29 + grow * 1.2
  const data: number[] = []
  const count = 24
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / count
    const b = from + ((to - from) * (i + 1)) / count
    data.push(...quad(at(a, radius - w), at(a, radius + w), at(b, radius + w), at(b, radius - w)))
  }
  const base = to - grow / radius
  data.push(...at(base, radius - h), ...at(base, radius + h), ...at(to + (0.55 + grow * 1.7) / radius, radius))
  return new Float32Array(data)
}

/** Half the width of longArrow with its outline, and a small gap to the edge of the picture */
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
function arrowPlacement({ axis, layers, turns }: Turn, slide: number): Placement {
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

/* The renderer */

function buildProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'Shader error')
  }
  return program
}

/** Layout: the attributes of each vertex, and how many numbers each has */
function buildMesh(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  data: Float32Array<ArrayBuffer>,
  layout: [name: string, size: number][],
): Mesh {
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  const stride = layout.reduce((sum, [, size]) => sum + size, 0)
  let offset = 0
  for (const [name, size] of layout) {
    const place = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(place)
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride * 4, offset * 4)
    offset += size
  }
  return { vao, count: data.length / stride }
}

type UniformName = 'projection' | 'model' | 'paint' | 'glow' | 'body' | 'pulse' | 'tint'
/** A program has no place for the names that it does not use. */
type Uniforms = Record<UniformName, WebGLUniformLocation | null>

function findUniforms(gl: WebGL2RenderingContext, program: WebGLProgram): Uniforms {
  const place = (name: UniformName) => gl.getUniformLocation(program, name)
  return {
    projection: place('projection'),
    model: place('model'),
    paint: place('paint'),
    glow: place('glow'),
    body: place('body'),
    pulse: place('pulse'),
    tint: place('tint'),
  }
}

interface Cubie {
  p: Vector
  /** The sticker on each of its sides, or -1 */
  stickers: number[]
  place: Matrix
}

const CUBIES: Cubie[] = []
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      if (x || y || z) {
        const p: Vector = [x, y, z]
        const stickers = [-1, -1, -1, -1, -1, -1]
        STICKERS.forEach((s, i) => {
          if (s.p.every((v, k) => v === p[k])) {
            stickers[s.face] = i
          }
        })
        CUBIES.push({ p, stickers, place: move3(p) })
      }
    }
  }
}

/** The colors of all cubies for the shader, and what they were made from */
interface Look {
  state: State
  glow: ReadonlySet<number>
  cubies: { paint: Float32Array; glow: Float32Array }[]
}

export class Renderer {
  canvas: HTMLCanvasElement
  onRestored?: () => void
  model: Float32Array<ArrayBuffer>
  look?: Look

  // setUp makes these, also after the browser took the drawing context away.
  gl!: WebGL2RenderingContext
  cube!: WebGLProgram
  box!: Mesh
  arrow!: WebGLProgram
  /** The outline and the inside of each arrow */
  arrows!: Record<ArrowShape, [Mesh, Mesh]>
  uniforms!: { cube: Uniforms; arrow: Uniforms }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => {
      this.setUp()
      this.onRestored?.()
    })
    this.model = new Float32Array(16)
    this.setUp()
  }

  setUp() {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true })
    if (!gl) {
      throw new Error('WebGL 2 is missing')
    }
    this.gl = gl
    this.cube = buildProgram(gl, CUBE_VERTEX, CUBE_FRAGMENT)
    this.box = buildMesh(gl, this.cube, roundedBox(), [
      ['position', 3],
      ['normal', 3],
      ['spot', 2],
      ['side', 1],
    ])
    this.arrow = buildProgram(gl, ARROW_VERTEX, ARROW_FRAGMENT)
    const mesh = (data: Float32Array<ArrayBuffer>) => buildMesh(gl, this.arrow, data, [['position', 2]])
    this.arrows = {
      straight: [mesh(straightArrow(0.08)), mesh(straightArrow(0))],
      round: [mesh(roundArrow(0.08)), mesh(roundArrow(0))],
      long: [mesh(longArrow(0.08)), mesh(longArrow(0))],
      ring: [mesh(ringArrow(0.08)), mesh(ringArrow(0))],
      arched: [mesh(archedArrow(0.08)), mesh(archedArrow(0))],
    }
    this.uniforms = { cube: findUniforms(gl, this.cube), arrow: findUniforms(gl, this.arrow) }
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  /**
   * The colors of all cubies for the shader.
   * They only change with a move, not with every picture.
   */
  lookOf(state: State, glow: ReadonlySet<number>) {
    if (this.look?.state === state && this.look.glow === glow) {
      return this.look
    }
    const cubies = CUBIES.map(({ stickers }) => ({
      paint: new Float32Array(stickers.flatMap((i) => (i < 0 ? [0, 0, 0, 0] : [...PAINT[state[i]!], 1]))),
      glow: new Float32Array(stickers.map((i) => (glow.has(i) ? 1 : 0))),
    }))
    this.look = { state, glow, cubies }
    return this.look
  }

  draw({ state, yaw, pitch, turning, glow, arrow, time }: Scene) {
    const { canvas } = this
    this.fitCanvas()
    this.clear()
    if (!canvas.width || !canvas.height) {
      return
    }
    const projection = projectionMatrix(canvas)
    const view = viewMatrix({ yaw, pitch })
    this.drawCubies(projection, view, this.lookOf(state, glow), turning, time)
    if (arrow) {
      this.drawArrow(projection, view, MOVES[arrow], time)
    }
  }

  /** As many pixels as the screen really has, up to a limit */
  fitCanvas() {
    const { canvas } = this
    const density = Math.min(window.devicePixelRatio || 1, 2.5)
    const width = Math.round(canvas.clientWidth * density)
    const height = Math.round(canvas.clientHeight * density)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
  }

  clear() {
    const { gl, canvas } = this
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  }

  drawCubies(projection: Matrix, view: Matrix, look: Look, turning: Turning | null, time: number) {
    const { gl } = this
    gl.useProgram(this.cube)
    const u = this.uniforms.cube
    gl.uniformMatrix4fv(u.projection, false, projection)
    gl.uniform3fv(u.body, BODY)
    gl.uniform1f(u.pulse, time ? 0.5 + 0.5 * Math.sin(time / 220) : 0)
    gl.bindVertexArray(this.box.vao)
    const turned = turning ? multiply(view, turn3(turning.axis, turning.angle)) : view
    CUBIES.forEach(({ p, place }, i) => {
      const { paint, glow } = look.cubies[i]!
      const base = turning?.layers.includes(p[turning.axis]) ? turned : view
      gl.uniformMatrix4fv(u.model, false, multiply(base, place, this.model))
      gl.uniform4fv(u.paint, paint)
      gl.uniform1fv(u.glow, glow)
      gl.drawArrays(gl.TRIANGLES, 0, this.box.count)
    })
  }

  drawArrow(projection: Matrix, view: Matrix, move: Turn, time: number) {
    const { gl } = this
    const slide = Math.sin(time / 260) * 0.12
    const isWhole = isWholeTurn(move)
    const { shape, matrix } = isWhole ? wholePlacement(move, slide, this.canvas) : arrowPlacement(move, slide)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.useProgram(this.arrow)
    const u = this.uniforms.arrow
    gl.uniformMatrix4fv(u.projection, false, projection)
    gl.uniformMatrix4fv(u.model, false, isWhole ? matrix : multiply(view, matrix))
    const [outline, inside] = this.arrows[shape]
    for (const { mesh, tint } of [
      { mesh: outline, tint: [0.1, 0.13, 0.28, 1] },
      { mesh: inside, tint: [1, 1, 1, 1] },
    ]) {
      gl.uniform4fv(u.tint, tint)
      gl.bindVertexArray(mesh.vao)
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count)
    }
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
  }

  /** The sticker under a point of the page, or null */
  pick(clientX: number, clientY: number, camera: Camera): Hit | null {
    const rect = this.canvas.getBoundingClientRect()
    const { x, y } = pictureScale(this.canvas)
    const ray: Vector = [
      (((clientX - rect.left) / rect.width) * 2 - 1) * x,
      (1 - ((clientY - rect.top) / rect.height) * 2) * y,
      -1,
    ]
    const view = viewMatrix(camera)
    // The inverse of a turn is its transpose.
    const back = (v: Vector) => vector((c) => view[c * 4]! * v[0] + view[c * 4 + 1]! * v[1] + view[c * 4 + 2]! * v[2])
    const from = back([0, 0, DISTANCE])
    const to = back(ray)
    let best: (Hit & { t: number }) | null = null
    for (const [index, { n, p }] of STICKERS.entries()) {
      const axis = axisOf(n)
      if (to[axis] * n[axis] >= 0) {
        continue
      }
      const t = (n[axis] * 1.5 - from[axis]) / to[axis]
      const spot = vector((i) => from[i] + to[i] * t)
      if (AXES.every((i) => i === axis || Math.abs(spot[i] - p[i]) <= 0.5) && (!best || t < best.t)) {
        best = { t, index, spot, normal: n }
      }
    }
    return best
  }
}
