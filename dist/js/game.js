// Turning the cube together with the mouse.
// Used for the exercises, for playing, and for solving a real cube.

import { apply, inverse } from './cube.js'
import { Guide } from './guide.js'
import { LESSONS } from './lessons.js'
import { SAY, STEP_TEXTS, praiseText } from './texts.js'
import { button, buttons, el, keepFocus, moveStrip, showMoves, speech, toolbar } from './ui.js'

const KEYS = 'rludfb'

/**
 * Always: the mouse shows every single move, and a wrong one swings back.
 * Without it the user turns freely and asks for tips.
 * idleText: what the mouse says without a tip, as a list of texts.
 * doneText and doneButtons: what comes after the last move.
 */
export class Game {
  constructor({ cube, panel }, options) {
    this.cube = cube
    this.panel = panel
    this.options = options
    this.start(options.state, options.saved)
    cube.canTurn = true
    cube.accepts = options.always ? (move) => this.guide.accepts(move) : null
    cube.onMove = (move) => this.record(move)
    cube.onWrongMove = () => {
      this.slipped = true
      this.render()
    }
    this.onKey = (e) => this.turnByKey(e)
    document.addEventListener('keydown', this.onKey)
  }

  stop() {
    document.removeEventListener('keydown', this.onKey)
  }

  start(state, saved) {
    this.history = []
    this.praise = []
    this.showsTip = Boolean(this.options.always)
    this.slipped = false
    this.guide = saved ? Guide.restore(saved) : new Guide(state, this.options.goal)
    this.cube.setState(state)
    this.render()
  }

  record(move) {
    const { guide } = this
    this.history.push({ move, guide: guide.copy() })
    const { stage, finished, planNumber } = guide
    const followed = guide.accepts(move)
    guide.follow(move, this.cube.state)
    this.slipped = false
    this.praise = guide.stage > stage && !guide.finished ? [praiseText(LESSONS[stage].title)] : []
    if (!this.options.always && followed && guide.planNumber !== planNumber) {
      this.showsTip = false
    }
    this.options.onChange?.(this.cube.state, guide)
    this.render()
    if (guide.finished && !finished) {
      this.options.onDone?.()
    }
  }

  async make(move) {
    if (!move || this.cube.isBusy) {
      return
    }
    if (await this.cube.play([move])) {
      this.record(move)
    }
  }

  async undo() {
    if (this.cube.isBusy || !this.history.length) {
      return
    }
    const { move, guide } = this.history.pop()
    if (await this.cube.play([inverse(move)], 260)) {
      this.guide = guide
      this.slipped = false
      this.praise = []
      this.options.onChange?.(this.cube.state, guide)
      this.render()
    }
  }

  /** Mixes the cube as fast as a storm. */
  async mix(moves) {
    if (this.cube.isBusy) {
      return
    }
    this.cube.point()
    const state = apply(this.cube.state, moves)
    if (await this.cube.play(moves, 90)) {
      this.start(state)
      this.options.onChange?.(state, this.guide)
    }
  }

  turnByKey(e) {
    const key = e.key.toLowerCase()
    if (e.ctrlKey || e.metaKey || e.altKey || key.length !== 1 || !KEYS.includes(key) || this.cube.isBusy) {
      return
    }
    this.cube.turn(key.toUpperCase() + (e.shiftKey ? "'" : ''))
  }

  get text() {
    const { guide, options } = this
    if (guide.finished) {
      return options.doneText()
    }
    if (this.slipped) {
      return SAY.slipped
    }
    if (!this.showsTip) {
      return [...this.praise, ...options.idleText(guide)]
    }
    return guide.isLost ? SAY.lost : [...this.praise, STEP_TEXTS[guide.step.text]]
  }

  render() {
    const { guide } = this
    const hint = this.showsTip && !guide.finished ? guide.hint : null
    this.cube.point(hint ? { piece: hint.piece, arrow: guide.expected } : {})
    keepFocus(this.panel, () =>
      this.panel.replaceChildren(
        this.options.path ? stagePath(guide.stage) : '',
        speech(this.text),
        hint ? moveStrip(hint.moves, hint.index) : '',
        guide.finished ? buttons(this.options.doneButtons()) : toolbar(this.turnButtons(hint)),
      ),
    )
    if (hint?.index) {
      showMoves(this.panel)
    } else {
      this.panel.scrollTop = 0
    }
  }

  turnButtons(hint) {
    const main = hint
      ? button('Dreh!', () => this.make(this.guide.expected), { kind: 'main', iconName: 'turn' })
      : button('Tipp', () => this.showTip(), { kind: 'main', iconName: 'bulb' })
    return [
      button('Zug zurück', () => this.undo(), { iconName: 'undo', disabled: !this.history.length }),
      main,
      this.options.moreButtons?.(),
    ]
  }

  showTip() {
    this.showsTip = true
    this.praise = []
    this.cube.look()
    this.render()
  }
}

/** Eight dots: which stage is done, and which one is next. */
function stagePath(stage) {
  return el(
    'ol',
    { class: 'path', 'aria-label': `${stage} von ${LESSONS.length} geschafft` },
    LESSONS.map((lesson, i) =>
      el(
        'li',
        { class: i < stage ? 'done' : i === stage ? 'now' : '', title: lesson.title },
        i < stage ? '✓' : String(i + 1),
      ),
    ),
  )
}
