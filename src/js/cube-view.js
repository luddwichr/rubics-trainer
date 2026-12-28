// The cube on the page: shows a state, plays moves, and turns swipes and taps into moves.

import { MOVES, SOLVED, apply, findPiece, inverse, isWholeTurn, moveFor } from './cube.js'
import { Renderer, cross, project } from './renderer.js'
import { calm } from './ui.js'

const QUARTER = Math.PI / 2
export const HOME = { yaw: -0.52, pitch: 0.5 }
const FROM_BELOW = { yaw: -0.52, pitch: -0.62 }
const STEEPEST = 1.25
const SWING_TIME = 320

/** The turn of the whole cube that a look around to the side stands for */
const sideMove = (quarters) => (quarters > 0 ? "y'" : 'y')

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)

export class CubeView {
  constructor(canvas) {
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
        this.onCancel()
        this.swingBack()
      }
    })
    new ResizeObserver(() => this.refresh()).observe(canvas)
  }

  /** Ends whatever is still moving, without counting it as a move. */
  halt() {
    this.session = (this.session ?? 0) + 1
    this.turning = null
    this.drag = null
    this.isBusy = false
  }

  /** Back to a plain cube, when another view takes over. */
  reset() {
    this.halt()
    this.state = SOLVED
    this.spinning = false
    this.canTurn = false
    this.onMove = null
    this.onTap = null
    this.onWrongMove = null
    // Which moves count.
    // All others swing back.
    // Null: the user turns freely, and every move counts.
    this.accepts = () => false
    this.point()
    this.look()
  }

  setState(state) {
    this.state = state
    this.updateGlow()
  }

  /** What glows, as the colors of a piece or as single stickers, and the move that the arrow shows */
  point({ piece = [], stickers = [], arrow = null } = {}) {
    this.piece = piece
    this.stickers = stickers
    this.arrow = arrow
    this.updateGlow()
  }

  updateGlow() {
    this.glow = new Set([...this.stickers, ...findPiece(this.state, this.piece)])
    this.refresh()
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

  paint(time) {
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
      state: this.state,
      ...this.camera,
      turning: this.turning,
      glow: this.glow,
      arrow: this.turning ? null : this.arrow,
      time: calm.matches ? 0 : time,
    })
    if ((this.arrow || this.glow.size || this.spinning) && !calm.matches) {
      this.refresh()
    }
  }

  get isSwaying() {
    return this.spinning && !this.drag && !calm.matches
  }

  /** Starts from wherever the camera is, and glides from there into the swaying. */
  sway(time) {
    this.swayStart ??= { time, yaw: this.camera.yaw - HOME.yaw, pitch: this.camera.pitch - HOME.pitch }
    const { time: start, yaw, pitch } = this.swayStart
    const passed = time - start
    const left = 1 - ease(Math.min(1, passed / SWING_TIME))
    this.camera.yaw = HOME.yaw + Math.sin(passed / 2600) * 0.45 + yaw * left
    this.camera.pitch = HOME.pitch + Math.sin(passed / 1900) * 0.12 + pitch * left
  }

  animate(duration, step) {
    const session = this.session
    return new Promise((resolve) => {
      let start
      const tick = (now) => {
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

  swingTo(goal) {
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
  async exclusively(animation) {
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
  play(moves, duration = 420) {
    this.onCancel()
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
        this.setState(apply(this.state, [move]))
      }
      return true
    })
  }

  /**
   * Makes a move for the user, by key for example.
   * It counts or swings back just like a swipe.
   */
  async turn(move) {
    if (await this.play([move], 260)) {
      this.settle(move)
    }
  }

  settle(move) {
    if (!this.accepts || this.accepts(move)) {
      this.onMove?.(move)
    } else {
      this.onWrongMove?.()
      this.play([inverse(move)], 300)
    }
  }

  /* Fingers and mouse */

  onDown(e) {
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
    }
  }

  onDrag(e) {
    const { drag } = this
    if (drag?.id !== e.pointerId) {
      return
    }
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.kind) {
      if (Math.hypot(dx, dy) < 9) {
        return
      }
      // While the arrow asks for a turn of the whole cube, a finger on the cube does not turn a single layer.
      drag.kind = drag.hit && this.canTurn && !this.asksForWholeTurn ? 'turn' : 'look'
      if (drag.kind === 'turn') {
        this.startTurn(dx, dy)
      }
    }
    if (drag.kind === 'turn') {
      this.dragSlice(dx, dy)
    } else {
      this.dragCamera(dx, dy)
    }
    this.refresh()
  }

  get asksForWholeTurn() {
    return Boolean(this.arrow) && isWholeTurn(MOVES[this.arrow])
  }

  get asksForHeadstand() {
    return this.arrow === 'x2'
  }

  /** While painting, every turn to the side counts, too, but the cube stays the right way up. */
  get canTurnOver() {
    return this.canTurn && !this.accepts
  }

  /** Without an arrow for it, only a long swipe past the top or bottom counts, so the user can still look at both. */
  isHeadstand(tilt) {
    if (this.asksForHeadstand) {
      return Math.abs(tilt) > QUARTER / 2
    }
    return this.canTurnOver && Math.abs(tilt) > QUARTER && Math.abs(this.camera.pitch) > QUARTER
  }

  dragSlice(dx, dy) {
    const { drag } = this
    const { axis, layer, along, unit } = drag.turn
    drag.angle = Math.max(-1.7, Math.min(1.7, ((dx * along[0] + dy * along[1]) / unit) * 0.75))
    this.turning = { axis, layers: [layer], angle: drag.angle }
  }

  dragCamera(dx, dy) {
    const { yaw, pitch } = this.drag
    const speed = 4.2 / Math.min(this.canvas.clientWidth, this.canvas.clientHeight)
    this.camera.yaw = yaw + dx * speed
    const steepest = this.asksForHeadstand || this.canTurnOver ? Math.PI : STEEPEST
    this.camera.pitch = Math.max(-steepest, Math.min(steepest, pitch + dy * speed))
  }

  /** Finds the slice that follows the finger. */
  startTurn(dx, dy) {
    const { hit } = this.drag
    const [x0, y0] = project(this.canvas, hit.spot, this.camera)
    const ways = [0, 1, 2]
      .filter((axis) => !hit.normal[axis])
      .map((axis) => {
        const way = [0, 1, 2].map((i) => (i === axis ? 1 : 0))
        const [x1, y1] = project(
          this.canvas,
          hit.spot.map((v, i) => v + way[i] * 0.2),
          this.camera,
        )
        const length = Math.hypot(x1 - x0, y1 - y0)
        const along = [(x1 - x0) / length, (y1 - y0) / length]
        return { way, unit: length / 0.2, along, fit: Math.abs(dx * along[0] + dy * along[1]) }
      })
    const { way, unit, along } = ways[0].fit > ways[1].fit ? ways[0] : ways[1]
    const spin = cross(hit.normal, way)
    const axis = spin.findIndex((v) => v !== 0)
    const layer = Math.max(-1, Math.min(1, Math.round(hit.spot[axis])))
    // The same finger movement, measured around the positive axis
    this.drag.turn = { axis, layer, unit, along: along.map((v) => v * spin[axis]) }
  }

  onUp(e) {
    const { drag } = this
    if (drag?.id !== e.pointerId) {
      return
    }
    this.drag = null
    if (!drag.kind) {
      if (drag.hit) {
        this.onTap?.(drag.hit.index)
      }
    } else if (drag.kind === 'turn') {
      this.finishTurn(drag)
    } else {
      this.finishLook(drag)
    }
  }

  onCancel() {
    if (this.drag?.kind === 'turn') {
      this.turning = null
      this.refresh()
    }
    this.drag = null
  }

  async finishTurn({ turn: { axis, layer }, angle }) {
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
      this.setState(apply(this.state, [move]))
      this.settle(move)
    } else {
      this.refresh()
    }
  }

  /**
   * The side that faces the user is always "front".
   * So after looking around, the state turns along.
   */
  finishLook(drag) {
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
    if (!this.accepts || (Math.abs(quarters) === 1 && this.accepts(sideMove(quarters)))) {
      this.turnSideways(quarters)
    }
    this.swingBack()
  }

  turnSideways(quarters) {
    const move = sideMove(quarters)
    for (let i = 0; i < Math.abs(quarters); i++) {
      this.camera.yaw -= Math.sign(quarters) * QUARTER
      this.setState(apply(this.state, [move]))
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
  finishHeadstand(direction) {
    this.camera.pitch -= direction * Math.PI
    this.camera.yaw *= -1
    this.setState(apply(this.state, ['x2']))
    this.onMove?.('x2')
  }
}
