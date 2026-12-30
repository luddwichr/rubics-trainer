// Turning the cube together with the mouse.
// Used for the exercises, for playing, and for solving a real cube.

import { apply, inverse } from './cube.ts'
import type { Move, State } from './cube.ts'
import { Guide } from './guide.ts'
import type { Hint, SavedGuide } from './guide.ts'
import { LESSONS } from './lessons.ts'
import { moveStrip, showMoves } from './pictures.ts'
import { SAY, STEP_TEXTS, praiseText } from './texts.ts'
import { trickCard } from './trick-card.ts'
import { addTurnButtons } from './turn-buttons.ts'
import { button, buttons, el, keepFocus, speech, toolbar } from './ui.ts'
import type { Child } from './ui.ts'
import type { App } from './view.ts'

/** What the keys turn. Together with Shift, they turn the other way. */
export const KEY_MOVES: readonly Move[] = ['R', 'L', 'U', 'D', 'F', 'B', 'y', 'x2']
export const keyOf = (move: Move) => move[0]!.toUpperCase()

interface Options {
  state: State
  /** The guide of an earlier visit, which goes on where it stopped */
  saved?: SavedGuide | undefined
  /** The number of stages after which the cube counts as finished */
  goal?: number
  /**
   * The mouse shows every single move, and a wrong one swings back.
   * Without it the user turns freely and asks for tips.
   */
  isGuided?: boolean
  /** Whether to show which stages are done */
  showsPath?: boolean
  /** Whether the user can open the card with the tricks of the current station */
  hasCard?: boolean
  /** What the mouse says without a tip */
  idleText: (guide: Guide) => string[]
  /** What the mouse says after the last move */
  doneText: () => string | string[]
  doneButtons: () => Child[]
  moreButtons?: () => Child[]
  onTip?: () => void
  onChange?: (state: State, guide: Guide) => void
  onDone?: () => void
}

export class Game {
  cube: App['cube']
  panel: App['panel']
  options: Options
  /** Every move with the guide from before it */
  history: { move: Move; guide: Guide }[] = []
  praise: string[] = []
  showsTip = false
  /** Whether the last move was a wrong one that has swung back */
  slipped = false
  /** The station whose card is open */
  cardStage: number | null = null
  // start sets it, for the first time in the constructor.
  guide!: Guide
  onKey: (e: KeyboardEvent) => void
  removeTurnButtons: (() => void) | undefined

  constructor({ cube, panel }: Pick<App, 'cube' | 'panel'>, options: Options) {
    this.cube = cube
    this.panel = panel
    this.options = options
    this.start(options.state, options.saved)
    cube.canTurn = true
    cube.accepts = options.isGuided ? (move: Move) => this.guide.accepts(move) : null
    cube.onMove = (move) => this.record(move)
    cube.onWrongMove = () => {
      this.slipped = true
      this.render()
    }
    this.onKey = (e) => this.turnByKey(e)
    document.addEventListener('keydown', this.onKey)
    if (!options.isGuided) {
      this.removeTurnButtons = addTurnButtons(cube.canvas, (move) => {
        if (!cube.isBusy) {
          cube.turn(move)
        }
      })
    }
  }

  stop() {
    document.removeEventListener('keydown', this.onKey)
    this.removeTurnButtons?.()
  }

  start(state: State, saved?: SavedGuide) {
    this.history = []
    this.praise = []
    this.showsTip = Boolean(this.options.isGuided)
    this.slipped = false
    this.cardStage = null
    this.guide = saved ? Guide.restore(saved, state) : new Guide(state, this.options.goal)
    this.cube.setState(state)
    this.render()
  }

  record(move: Move) {
    const { guide } = this
    this.history.push({ move, guide: guide.copy() })
    const { stage, finished, planNumber } = guide
    const followed = guide.accepts(move)
    guide.follow(move, this.cube.state)
    if (!this.options.isGuided && followed && guide.planNumber !== planNumber) {
      this.showsTip = false
    }
    this.showTurned(guide.stage > stage && !guide.finished ? [praiseText(LESSONS[stage]!.title)] : [])
    if (guide.finished && !finished) {
      this.options.onDone?.()
    }
  }

  async make(move: Move | undefined) {
    if (!move || this.cube.isBusy) {
      return
    }
    if (await this.cube.play([move])) {
      this.record(move)
    }
  }

  async undo() {
    const last = this.cube.isBusy ? undefined : this.history.pop()
    if (!last) {
      return
    }
    const { move, guide } = last
    if (await this.cube.play([inverse(move)], 260)) {
      this.guide = guide
      this.showTurned([])
    }
  }

  /** After a turn was made or taken back */
  showTurned(praise: string[]) {
    this.slipped = false
    this.praise = praise
    this.closeDoneCard()
    this.options.onChange?.(this.cube.state, this.guide)
    this.render()
  }

  /** Mixes the cube as fast as a storm. */
  async mix(moves: readonly Move[]) {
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

  turnByKey(e: KeyboardEvent) {
    const move = KEY_MOVES.find((name) => keyOf(name) === e.key.toUpperCase())
    if (e.ctrlKey || e.metaKey || e.altKey || !move || this.cube.isBusy) {
      return
    }
    this.cube.turn(e.shiftKey ? inverse(move) : move)
  }

  get isCardOpen() {
    return this.cardStage !== null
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
        this.options.showsPath ? stagePath(guide.stage) : '',
        this.cardStage === null ? speech(this.text) : trickCard(this.cardStage),
        hint ? moveStrip(hint.moves, hint.index) : '',
        guide.finished ? buttons(this.options.doneButtons()) : toolbar(this.turnButtons(hint)),
      ),
    )
    if (hint?.index) {
      showMoves(this.panel)
    } else if (!this.isCardOpen) {
      this.panel.scrollTop = 0
    }
  }

  cardButton() {
    const toggle = button('Merkzettel', () => this.toggleCard(), { iconName: 'list' })
    toggle.setAttribute('aria-expanded', String(this.isCardOpen))
    return toggle
  }

  /** The card stays when a new plan starts at an earlier station. */
  closeDoneCard() {
    if (this.cardStage !== null && this.guide.stage > this.cardStage) {
      this.cardStage = null
    }
  }

  toggleCard() {
    this.cardStage = this.isCardOpen ? null : this.guide.stage
    this.showsTip = false
    this.render()
    this.panel.scrollTop = 0
  }

  turnButtons(hint: Hint | null): Child[] {
    const main = hint
      ? button('Dreh!', () => this.make(this.guide.expected), { kind: 'main', iconName: 'turn' })
      : button('Tipp', () => this.showTip(), { kind: 'main', iconName: 'bulb' })
    return [
      button('Zug zurück', () => this.undo(), { iconName: 'undo', disabled: !this.history.length }),
      main,
      this.options.hasCard && this.cardButton(),
      this.options.moreButtons?.(),
    ]
  }

  showTip() {
    this.showsTip = true
    this.cardStage = null
    this.praise = []
    this.options.onTip?.()
    this.cube.look()
    this.render()
  }
}

/** Eight dots: which stage is done, and which one is next. */
function stagePath(stage: number) {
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
