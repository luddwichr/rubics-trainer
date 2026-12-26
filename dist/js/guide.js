// Walks along the plan of the solver together with the user: knows the next move, notices a wrong one and how to
// get back, and makes a new plan whenever a piece has found its place.

import { inverse } from './cube.js'
import { STAGE_COUNT, nextPlan, stagesDone } from './solver.js'
import { STEP_TEXTS } from './texts.js'

/** After this many moves off the path, a new plan is better than going all the way back. */
const LONGEST_DETOUR = 12

/** The steps of a stored plan can come from another version of the app, with other keys for the texts. */
const hasText = ({ text, shortcut }) => text in STEP_TEXTS && (shortcut?.steps ?? []).every(hasText)

export class Guide {
  constructor(state, goal = STAGE_COUNT) {
    this.goal = goal
    this.makePlan(state)
  }

  /** Goes on where a stored guide stopped, or makes a new plan for the cube when a step has no text. */
  static restore(saved, state) {
    return saved.steps.every(hasText)
      ? Object.assign(Object.create(Guide.prototype), saved)
      : new Guide(state, saved.goal)
  }

  /** Nothing inside a guide is ever changed in place, so sharing the parts is safe. */
  copy() {
    return Object.assign(Object.create(Guide.prototype), this)
  }

  makePlan(state) {
    this.planNumber = (this.planNumber ?? 0) + 1
    this.finished = stagesDone(state) >= this.goal
    const plan = this.finished ? null : nextPlan(state)
    this.stage = plan?.stage ?? this.goal
    this.steps = plan?.steps ?? []
    this.stepIndex = 0
    this.moveIndex = 0
    this.wayBack = []
  }

  get step() {
    return this.steps[this.stepIndex]
  }

  get isLost() {
    return this.wayBack.length > 0
  }

  /** What to show right now: the moves, which of them is next, and the piece to look at */
  get hint() {
    return this.isLost
      ? { moves: [this.wayBack.at(-1)], index: 0, piece: [] }
      : { moves: this.step.moves, index: this.moveIndex, piece: this.step.piece }
  }

  get expected() {
    return this.wayBack.at(-1) ?? this.step?.moves[this.moveIndex]
  }

  /** Turning twice leads to the same place in both directions. */
  isTwiceTheOtherWay(move) {
    const { moves } = this.step
    const at = this.moveIndex
    return moves[at] === inverse(move) && moves[at + 1] === moves[at] && moves[at - 1] !== moves[at]
  }

  accepts(move) {
    const isOtherWay = () => !this.isLost && (this.isTwiceTheOtherWay(move) || this.isShortcut(move))
    return !this.finished && (move === this.expected || isOtherWay())
  }

  /** Whether the user starts to ride the lift backwards where that is shorter */
  isShortcut(move) {
    return this.moveIndex === 0 && this.step.shortcut?.steps[0].moves[0] === move
  }

  /** Tells the guide about a move that was made, and how the cube looks now. */
  follow(move, state) {
    if (this.finished) {
      this.makePlan(state)
    } else if (this.accepts(move)) {
      this.goOn(move, state)
    } else if (stagesDone(state) >= this.stage) {
      // Nothing is broken, the user just goes their own way.
      this.makePlan(state)
    } else {
      this.wayBack = [...this.wayBack, inverse(move)]
      if (this.wayBack.length > LONGEST_DETOUR) {
        this.makePlan(state)
      }
    }
  }

  /** The user does a double turn the other way round, so the plan does, too. */
  turnTwiceWith(move) {
    const at = this.moveIndex
    const moves = this.step.moves.map((m, i) => (i === at || i === at + 1 ? move : m))
    this.steps = this.steps.map((step) => (step === this.step ? { ...step, moves } : step))
  }

  takeShortcut() {
    const { steps, replaces } = this.step.shortcut
    this.steps = this.steps.toSpliced(this.stepIndex, replaces, ...steps)
  }

  goOn(move, state) {
    if (this.isLost) {
      this.wayBack = this.wayBack.slice(0, -1)
      return
    }
    if (this.isShortcut(move)) {
      this.takeShortcut()
    } else if (move !== this.expected) {
      this.turnTwiceWith(move)
    }
    this.moveIndex++
    if (this.moveIndex === this.step.moves.length) {
      this.stepIndex++
      this.moveIndex = 0
    }
    if (this.stepIndex === this.steps.length) {
      this.makePlan(state)
    }
  }
}
