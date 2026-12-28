// Draws the cube with WebGL: 26 small rounded boxes with stickers, and the arrow that shows the next move.

import { ARROWS, placeArrow, quad } from './arrows.ts'
import type { ArrowShape } from './arrows.ts'
import { DISTANCE, cross, move3, multiply, pictureScale, projectionMatrix, turn3, viewMatrix } from './viewpoint.ts'
import type { Camera, Matrix } from './viewpoint.ts'
import { AXES, FACES, MOVES, STICKERS, axisOf, vector } from './cube.ts'
import type { Axis, Move, State, Sticker, Turn, Vector } from './cube.ts'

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
  arrow: Move | undefined
  time: number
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
/** The width of the dark line around an arrow */
const OUTLINE = 0.08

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
    const meshes = (shape: ArrowShape): [Mesh, Mesh] => {
      const [outline, inside] = [ARROWS[shape](OUTLINE), ARROWS[shape](0)]
      return [
        buildMesh(gl, this.arrow, outline, [['position', 2]]),
        buildMesh(gl, this.arrow, inside, [['position', 2]]),
      ]
    }
    this.arrows = {
      straight: meshes('straight'),
      round: meshes('round'),
      long: meshes('long'),
      ring: meshes('ring'),
      arched: meshes('arched'),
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

  drawArrow(projection: Matrix, view: Matrix, turn: Turn, time: number) {
    const { gl } = this
    const slide = Math.sin(time / 260) * 0.12
    const { shape, matrix } = placeArrow(turn, slide, view, this.canvas)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.useProgram(this.arrow)
    const u = this.uniforms.arrow
    gl.uniformMatrix4fv(u.projection, false, projection)
    gl.uniformMatrix4fv(u.model, false, matrix)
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
