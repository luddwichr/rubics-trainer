// The cube on the page: shows a state, plays moves, and turns swipes and taps into moves.

import { cross, isInSight, project } from './viewpoint.ts'
import type { Camera } from './viewpoint.ts'
import {
  AXES,
  CENTERS,
  MOVES,
  SOLVED,
  STICKERS,
  apply,
  axisOf,
  findPiece,
  inverse,
  isWholeTurn,
  moveFor,
  recolor,
  vector,
} from './cube.ts'
import type { Axis, Color, Move, Piece, State } from './cube.ts'
import { Renderer } from './renderer.ts'
import type { Hit, Turning } from './renderer.ts'
import { calm } from './ui.ts'

/** A slice that follows the finger */
interface SliceDrag {
  axis: Axis
  layer: number
  /** The way of the finger that turns the slice, on the page */
  along: readonly [x: number, y: number]
  /** The length of one unit of the cube on the page, in pixels */
  unit: number
  angle: number
}

interface Drag extends Camera {
  id: number
  x: number
  y: number
  hit: Hit | null
  /** What the finger turns, once it has moved far enough to tell */
  target: SliceDrag | 'camera' | null
}

const QUARTER = Math.PI / 2
export const HOME: Camera = { yaw: -0.52, pitch: 0.5 }
const FROM_BELOW: Camera = { yaw: -0.52, pitch: -0.62 }
const STEEPEST = 1.25
const SWING_TIME = 320
/** How far the camera goes while the finger crosses the shorter side of the picture, in radians */
const CAMERA_REACH = 6.5

/** The turn of the whole cube that a look around to the side stands for */
const sideMove = (quarters: number) => (quarters > 0 ? "y'" : 'y')

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)

export class CubeView {
  canvas: HTMLCanvasElement
  renderer: Renderer
  camera: Camera
  /** Changes when another view takes over. */
  session = 0
  frame: number | null = null
  /** Where the camera was when the swaying began */
  swayStart: (Camera & { time: number }) | null = null

  /** The colors in which the cube is painted. The state always keeps the colors that a view has set. */
  centers = CENTERS

  // reset sets all of these, for the first time in the constructor.
  state!: State
  turning!: Turning | null
  drag!: Drag | null
  isBusy!: boolean
  /** Whether the cube sways when nobody touches it, to show that nothing is to do */
  canSway!: boolean
  canTurn!: boolean
  onMove!: ((move: Move) => void) | null
  onTap!: ((sticker: number) => void) | null
  onWrongMove!: (() => void) | null
  /**
   * Which moves count.
   * All others swing back.
   * Null: the user turns freely, and every move counts.
   */
  accepts!: ((move: Move) => boolean) | null
  piece!: Piece
  stickers!: readonly number[]
  arrow!: Move | undefined
  glow!: ReadonlySet<number>
  /** The state in the colors of the middles */
  painted!: State
  /** Where the camera swings back to */
  rest!: Camera

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new Renderer(canvas)
    this.renderer.onRestored = () => this.refresh()
    this.camera = { ...HOME }
    this.reset()
    canvas.addEventListener('pointerdown', (e) => this.onDown(e))
    canvas.addEventListener('pointermove', (e) => this.onDrag(e))
    canvas.addEventListener('pointerup', (e) => this.onUp(e))
    canvas.addEventListener('pointercancel', (e) => {
      if (this.drag?.id === e.pointerId) {
        this.dropDrag()
        this.swingBack()
      }
    })
    new ResizeObserver(() => this.refresh()).observe(canvas)
  }

  /** Ends whatever is still moving, without counting it as a move. */
  halt() {
    this.session++
    this.turning = null
    this.drag = null
    this.isBusy = false
  }

  /** Back to a plain cube, when another view takes over. */
  reset() {
    this.halt()
    this.state = SOLVED
    this.canSway = false
    this.canTurn = false
    this.onMove = null
    this.onTap = null
    this.onWrongMove = null
    this.accepts = () => false
    this.point()
    this.look()
  }

  setState(state: State) {
    this.state = state
    this.updateLook()
  }

  setCenters(centers: readonly Color[]) {
    this.centers = centers
    this.updateLook()
  }

  applyMove(move: Move) {
    this.setState(apply(this.state, [move]))
  }

  /** What glows, as the colors of a piece or as single stickers, and the move that the arrow shows */
  point({
    piece = [],
    stickers = [],
    arrow,
  }: { piece?: Piece | undefined; stickers?: readonly number[] | undefined; arrow?: Move | undefined } = {}) {
    this.piece = piece
    this.stickers = stickers
    this.arrow = arrow
    this.updateLook()
  }

  updateLook() {
    this.painted = recolor(this.state, this.centers)
    this.glow = new Set([...this.stickers, ...findPiece(this.state, this.piece)])
    this.refresh()
  }

  /** Whether the user sees one of the stickers, from where the camera is */
  shows(stickers: readonly number[]) {
    return stickers.some((i) => isInSight(STICKERS[i]!.n, this.camera))
  }

  look(fromBelow = false) {
    this.rest = fromBelow ? FROM_BELOW : HOME
    return this.swingTo(this.rest)
  }

  refresh() {
    this.frame ??= requestAnimationFrame((time) => {
      this.frame = null
      this.paint(time)
    })
  }

  paint(time: number) {
    // Some views hide the cube.
    // The ResizeObserver starts the drawing again.
    if (!this.canvas.clientWidth) {
      return
    }
    if (this.isSwaying) {
      this.sway(time)
    } else {
      this.swayStart = null
    }
    this.renderer.draw({
      state: this.painted,
      ...this.camera,
      turning: this.turning,
      glow: this.glow,
      arrow: this.turning ? undefined : this.arrow,
      time: calm.matches ? 0 : time,
    })
    if ((this.arrow || this.glow.size || this.canSway) && !calm.matches) {
      this.refresh()
    }
  }

  get isSwaying() {
    return this.canSway && !this.drag && !calm.matches
  }

  /** Starts from wherever the camera is, and glides from there into the swaying. */
  sway(time: number) {
    this.swayStart ??= { time, yaw: this.camera.yaw - HOME.yaw, pitch: this.camera.pitch - HOME.pitch }
    const { time: start, yaw, pitch } = this.swayStart
    const passed = time - start
    const left = 1 - ease(Math.min(1, passed / SWING_TIME))
    this.camera.yaw = HOME.yaw + Math.sin(passed / 2600) * 0.45 + yaw * left
    this.camera.pitch = HOME.pitch + Math.sin(passed / 1900) * 0.12 + pitch * left
  }

  /**
   * Calls step with the progress from 0 to 1.
   * Resolves to false when another view took over.
   */
  animate(duration: number, step: (progress: number) => void) {
    const session = this.session
    return new Promise<boolean>((resolve) => {
      let start: number | undefined
      const tick = (now: number) => {
        start ??= now
        const t = duration ? Math.min(1, (now - start) / duration) : 1
        if (session !== this.session) {
          resolve(false)
          return
        }
        step(ease(t))
        this.refresh()
        if (t < 1) {
          requestAnimationFrame(tick)
        } else {
          resolve(true)
        }
      }
      requestAnimationFrame(tick)
    })
  }

  swingTo(goal: Camera) {
    const { yaw, pitch } = this.camera
    if (Math.abs(yaw - goal.yaw) + Math.abs(pitch - goal.pitch) < 0.001) {
      return Promise.resolve(true)
    }
    return this.animate(calm.matches ? 0 : SWING_TIME, (t) => {
      this.camera.yaw = yaw + (goal.yaw - yaw) * t
      this.camera.pitch = pitch + (goal.pitch - pitch) * t
    })
  }

  /**
   * Runs an animation during which the user cannot turn anything.
   * Resolves to false when another view took over.
   */
  async exclusively(animation: () => Promise<boolean>) {
    const { session } = this
    this.isBusy = true
    const done = await animation()
    if (session === this.session) {
      this.isBusy = false
    }
    return done
  }

  /**
   * Plays moves one after the other.
   * Resolves to false when another view took over meanwhile.
   */
  play(moves: readonly Move[], duration = 420) {
    this.dropDrag()
    return this.exclusively(async () => {
      // Longer series, like mixing, do not need to swing back first.
      if ((moves.length === 1 || this.isPastTop) && !(await this.swingTo(this.rest))) {
        return false
      }
      for (const move of moves) {
        const { axis, layers, turns } = MOVES[move]
        const done = await this.animate(duration * (isWholeTurn(MOVES[move]) ? 1.5 : 1), (t) => {
          this.turning = { axis, layers, angle: turns * QUARTER * t }
        })
        if (!done) {
          return false
        }
        this.turning = null
        this.applyMove(move)
      }
      return true
    })
  }

  /**
   * Makes a move for the user, by key or arrow button for example.
   * It counts or swings back just like a swipe.
   */
  async turn(move: Move) {
    if (await this.play([move], 260)) {
      this.settle(move)
    }
  }

  settle(move: Move) {
    if (!this.accepts || this.accepts(move)) {
      this.onMove?.(move)
    } else {
      this.onWrongMove?.()
      this.play([inverse(move)], 300)
    }
  }

  /* Fingers and mouse */

  onDown(e: PointerEvent) {
    if (this.drag || this.isBusy || (e.pointerType === 'mouse' && e.button !== 0)) {
      return
    }
    this.canvas.setPointerCapture(e.pointerId)
    const { yaw, pitch } = this.camera
    this.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw,
      pitch,
      hit: this.renderer.pick(e.clientX, e.clientY, this.camera),
      target: null,
    }
  }

  onDrag(e: PointerEvent) {
    const { drag } = this
    if (drag?.id !== e.pointerId) {
      return
    }
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.target) {
      if (Math.hypot(dx, dy) < 9) {
        return
      }
      // While the arrow asks for a turn of the whole cube, a finger on the cube does not turn a single layer.
      const canTurnSlice = this.canTurn && !this.asksForWholeTurn
      drag.target = drag.hit && canTurnSlice ? this.findSlice(drag.hit, dx, dy) : 'camera'
    }
    if (drag.target === 'camera') {
      this.dragCamera(drag, dx, dy)
    } else {
      this.dragSlice(drag.target, dx, dy)
    }
    this.refresh()
  }

  get asksForWholeTurn() {
    return this.arrow !== undefined && isWholeTurn(MOVES[this.arrow])
  }

  get asksForHeadstand() {
    return this.arrow === 'x2'
  }

  /** While painting, every turn to the side counts, too, but the cube stays the right way up. */
  get canTurnOver() {
    return this.canTurn && !this.accepts
  }

  /** Without an arrow for it, only a long swipe past the top or bottom counts, so the user can still look at both. */
  isHeadstand(tilt: number) {
    if (this.asksForHeadstand) {
      return Math.abs(tilt) > QUARTER / 2
    }
    return this.canTurnOver && Math.abs(tilt) > QUARTER && Math.abs(this.camera.pitch) > QUARTER
  }

  dragSlice(slice: SliceDrag, dx: number, dy: number) {
    const { axis, layer, along, unit } = slice
    slice.angle = Math.max(-1.7, Math.min(1.7, ((dx * along[0] + dy * along[1]) / unit) * 0.75))
    this.turning = { axis, layers: [layer], angle: slice.angle }
  }

  dragCamera({ yaw, pitch }: Camera, dx: number, dy: number) {
    const speed = CAMERA_REACH / Math.min(this.canvas.clientWidth, this.canvas.clientHeight)
    this.camera.yaw = yaw + dx * speed
    const steepest = this.asksForHeadstand || this.canTurnOver ? Math.PI : STEEPEST
    this.camera.pitch = Math.max(-steepest, Math.min(steepest, pitch + dy * speed))
  }

  /** Finds the slice that follows the finger. */
  findSlice(hit: Hit, dx: number, dy: number): SliceDrag {
    const [x0, y0] = project(this.canvas, hit.spot, this.camera)
    const ways = AXES.filter((axis) => !hit.normal[axis]).map((axis) => {
      const way = vector((i) => (i === axis ? 1 : 0))
      const [x1, y1] = project(
        this.canvas,
        vector((i) => hit.spot[i] + way[i] * 0.2),
        this.camera,
      )
      const length = Math.hypot(x1 - x0, y1 - y0)
      const [x, y] = [(x1 - x0) / length, (y1 - y0) / length]
      return { way, unit: length / 0.2, x, y, fit: Math.abs(dx * x + dy * y) }
    })
    const { way, unit, x, y } = ways.reduce((best, other) => (best.fit > other.fit ? best : other))
    const spin = cross(hit.normal, way)
    const axis = axisOf(spin)
    const layer = Math.max(-1, Math.min(1, Math.round(hit.spot[axis])))
    // The same finger movement, measured around the positive axis
    return { axis, layer, unit, along: [x * spin[axis], y * spin[axis]], angle: 0 }
  }

  onUp(e: PointerEvent) {
    const { drag } = this
    if (drag?.id !== e.pointerId) {
      return
    }
    this.drag = null
    if (!drag.target) {
      if (drag.hit) {
        this.onTap?.(drag.hit.index)
      }
    } else if (drag.target === 'camera') {
      this.finishLook(drag)
    } else {
      this.finishTurn(drag.target)
    }
  }

  dropDrag() {
    if (this.drag?.target && this.drag.target !== 'camera') {
      this.turning = null
      this.refresh()
    }
    this.drag = null
  }

  async finishTurn({ axis, layer, angle }: SliceDrag) {
    const quarters = Math.abs(angle) > 0.38 ? Math.sign(angle) : 0
    const done = await this.exclusively(() =>
      this.animate(calm.matches ? 0 : 140, (t) => {
        this.turning = { axis, layers: [layer], angle: angle + (quarters * QUARTER - angle) * t }
      }),
    )
    if (!done) {
      return
    }
    this.turning = null
    if (quarters) {
      const move = moveFor(axis, layer, quarters)
      this.applyMove(move)
      this.settle(move)
    } else {
      this.refresh()
    }
  }

  /**
   * The side that faces the user is always "front".
   * So after looking around, the state turns along.
   */
  finishLook(drag: Drag) {
    const tilt = this.camera.pitch - drag.pitch
    const quarters = Math.round((this.camera.yaw - this.rest.yaw) / QUARTER)
    if (this.isHeadstand(tilt)) {
      // Seen from the other side, the same way to the side is the opposite turn.
      const sideways = this.asksForHeadstand ? 0 : -quarters
      this.finishHeadstand(Math.sign(tilt))
      this.turnSideways(sideways)
      this.swingTo(this.rest)
      return
    }
    if (!this.accepts) {
      this.turnSideways(quarters)
    } else if (quarters && this.accepts(sideMove(quarters))) {
      // Only one turn is asked for, however far the finger went.
      this.turnSideways(Math.sign(quarters))
    }
    this.swingBack()
  }

  turnSideways(quarters: number) {
    const move = sideMove(quarters)
    for (let i = 0; i < Math.abs(quarters); i++) {
      this.camera.yaw -= Math.sign(quarters) * QUARTER
      this.applyMove(move)
      this.onMove?.(move)
    }
  }

  /** Only a user who turns freely keeps looking from where the finger let go. */
  swingBack() {
    if (this.isSwaying) {
      return // The swaying brings the camera back.
    }
    if (this.accepts || this.asksForHeadstand) {
      this.swingTo(this.rest)
    } else if (this.isPastTop) {
      this.swingTo({ yaw: this.camera.yaw, pitch: Math.sign(this.camera.pitch) * STEEPEST })
    }
  }

  get isPastTop() {
    return Math.abs(this.camera.pitch) > STEEPEST
  }

  /** The camera has gone around the cube, so it goes back while the state turns, which looks the same. */
  finishHeadstand(direction: number) {
    this.camera.pitch -= direction * Math.PI
    this.camera.yaw *= -1
    this.applyMove('x2')
    this.onMove?.('x2')
  }
}
