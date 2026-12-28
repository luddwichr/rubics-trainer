// Finds the way home, the way the user does it: eight stages, one simple rule per stage, yellow on top until the end.
// The answer is a plan: a list of steps, each with a key for its text (texts.ts), the moves, and the piece to look at.

import {
  B,
  CORNERS,
  D,
  EDGES,
  F,
  FACES,
  L,
  R,
  U,
  apply,
  center,
  colorsOf,
  findPiece,
  homeColor,
  inverse,
  inverseAll,
  isSolved,
  parse,
  sameColors,
  slotDone,
} from './cube.ts'
import type { Move, Piece, Slot, State } from './cube.ts'
import type { StepText } from './texts.ts'

type Moves = readonly Move[]

export interface Step {
  text: StepText
  moves: Moves
  /** The colors of the piece to look at, or none */
  piece: Piece
  /** Other steps that also lead to the end of this one and those after it */
  shortcut?: {
    steps: Step[]
    /** How many steps they replace */
    replaces: number
  }
}

interface StagePlan {
  stage: number
  steps: Step[]
}

const LIFT_RIGHT: Moves = parse("R U R' U'")
const LIFT_LEFT: Moves = parse("L' U' L U")

/** The parts of each trick, which the pictures of its moves keep apart */
export const TRICK_PARTS = {
  lift: [LIFT_RIGHT],
  liftBack: [inverseAll(LIFT_RIGHT)],
  liftLeft: [LIFT_LEFT],
  changeRight: [['U'], LIFT_RIGHT, ['y'], LIFT_LEFT],
  changeLeft: [["U'"], LIFT_LEFT, ["y'"], LIFT_RIGHT],
  door: [parse("F R U R' U' F'")],
  carousel: [parse("R U R' U R U U R'")],
  swap: [parse("U R U' L' U R' U' L")],
} satisfies Record<string, readonly Moves[]>
type Trick = keyof typeof TRICK_PARTS
export const TRICKS = Object.fromEntries(
  Object.entries(TRICK_PARTS).map(([trick, parts]) => [trick, parts.flat()]),
) as Record<Trick, Move[]>

/** What the mouse says for the parts of a change after the first one */
const CHANGE_TEXTS = {
  changeRight: ['rideRight', 'changeToLeft', 'rideLeft'],
  changeLeft: ['rideLeft', 'changeToRight', 'rideRight'],
} satisfies Partial<Record<Trick, StepText[]>>

const TURNS: readonly Moves[] = [[], ['y'], ["y'"], ['y', 'y']]
const TOP_TURNS: readonly Moves[] = [[], ['U'], ["U'"], ['U', 'U']]
const BOTTOM_TURNS: readonly Moves[] = [[], ['D'], ["D'"], ['D', 'D']]

const BOTTOM_EDGES = EDGES.slice(4, 8)
const MIDDLE_EDGES = EDGES.slice(8, 12)
const TOP_EDGES = EDGES.slice(0, 4)
const BOTTOM_CORNERS = CORNERS.slice(4, 8)
const TOP_CORNERS = CORNERS.slice(0, 4)
const EDGE_UR = TOP_EDGES[0]!
const EDGE_UF = TOP_EDGES[1]!
const EDGE_UL = TOP_EDGES[2]!
const EDGE_UB = TOP_EDGES[3]!
const EDGE_DF = BOTTOM_EDGES[1]!
const EDGE_FR = MIDDLE_EDGES[0]!
const CORNER_UFR = TOP_CORNERS[0]!
const CORNER_DFR = BOTTOM_CORNERS[0]!

type Check = (state: State) => boolean

const isOneOf = (slots: readonly Slot[], slot: Slot) => slots.includes(slot)
const homeColors = (state: State, slot: Slot) => slot.map((i) => homeColor(state, i))

const TO_YELLOW_TOP: Record<(typeof FACES)[number], Moves> = {
  [U]: [],
  [R]: ["z'"],
  [F]: ['x'],
  [D]: ['x2'],
  [L]: ['z'],
  [B]: ["x'"],
}
/** Whole turns that bring yellow to the top. */
const toYellowTop = (state: State) => TO_YELLOW_TOP[FACES.find((face) => center(state, face) === 'y')!]

const isUpsideDown = (state: State) => center(state, D) === 'y'

const isPetal = (state: State, slot: Slot) => state[slot[0]!] === 'w'
/** White edges that are petals, or already further along in their place at the bottom */
const flowerScore = (state: State) =>
  TOP_EDGES.filter((slot) => isPetal(state, slot)).length + BOTTOM_EDGES.filter((slot) => slotDone(state, slot)).length
const allDone = (slots: readonly Slot[]) => (state: State) => slots.every((slot) => slotDone(state, slot))
const isCornerHome = (state: State, slot: Slot) => sameColors(colorsOf(state, slot), homeColors(state, slot))

interface Stage {
  isDone: Check
  /** Adds the next few steps: up to where one piece has found its place, or one trick is done */
  addSteps: (plan: Plan) => void
}
const STAGES: Stage[] = [
  { isDone: (s) => flowerScore(s) === 4, addSteps: addPetal },
  { isDone: allDone(BOTTOM_EDGES), addSteps: addCross },
  { isDone: allDone(BOTTOM_CORNERS), addSteps: addCorner },
  { isDone: allDone(MIDDLE_EDGES), addSteps: addMiddle },
  { isDone: (s) => TOP_EDGES.every(([top]) => s[top] === 'y'), addSteps: addYellowCross },
  { isDone: allDone(TOP_EDGES), addSteps: addCarousel },
  { isDone: (s) => TOP_CORNERS.every((slot) => isCornerHome(s, slot)), addSteps: addSwap },
  { isDone: isSolved, addSteps: addHeadstand },
]
export const STAGE_COUNT = STAGES.length

/** How many stages are done, from 0 to 8, however the cube is held. */
export function stagesDone(state: State) {
  const upright = apply(state, toYellowTop(state))
  const open = STAGES.findIndex(({ isDone }) => !isDone(upright))
  return open < 0 ? STAGE_COUNT : open
}

/** Collects steps while it keeps track of how the cube looks after them. */
class Plan {
  steps: Step[] = []
  state: State
  constructor(state: State) {
    this.state = state
  }
  add(text: StepText, moves: Moves, piece: Piece = []) {
    if (!moves.length) {
      return
    }
    this.steps.push({ text, moves, piece })
    this.state = apply(this.state, moves)
  }
  /** Rides the lift until the check holds. */
  addLifts(text: 'cornerLift' | 'twistLift', piece: Piece, check: Check) {
    const first = this.steps.length
    for (let count = 1; count <= 6; count++) {
      this.add(count === 1 ? text : `${text}Again`, TRICKS.lift, piece)
      if (check(this.state)) {
        this.addShortcut(first, count)
        return
      }
    }
    throw new Error('The lift does not lead there')
  }
  /**
   * Six rides lead back to the start, so for more than three it is shorter to ride backwards.
   * The first ride knows the steps that can replace all of them.
   */
  addShortcut(first: number, count: number) {
    if (count > 3) {
      const ride = this.steps[first]!
      const texts = (['liftBack', 'liftBackAgain'] as const).slice(0, 6 - count)
      const steps = texts.map((text) => ({ text, moves: TRICKS.liftBack, piece: ride.piece }))
      ride.shortcut = { steps, replaces: count }
    }
  }
  /** Rides both lifts, with a step for each part. */
  addChange(text: StepText, trick: keyof typeof CHANGE_TEXTS, piece: Piece) {
    const texts = [text, ...CHANGE_TEXTS[trick]]
    TRICK_PARTS[trick].forEach((moves, i) => this.add(texts[i]!, moves, piece))
  }
}

/** The first of the given move lists after which the check holds. */
const firstThat = (state: State, options: readonly Moves[], check: Check) =>
  options.find((moves) => check(apply(state, moves)))

/** The cheapest pair: turn the whole cube, then turn one layer, until the check holds. */
function holdAndTurn(state: State, layerTurns: readonly Moves[], check: Check) {
  const options = TURNS.flatMap((hold) => layerTurns.map((turn) => ({ hold, turn }))).toSorted(
    (a, b) => a.hold.length + a.turn.length - b.hold.length - b.turn.length,
  )
  return options.find(({ hold, turn }) => check(apply(apply(state, hold), turn)))
}

// Only turns that are easy to see from the front
const FLOWER_MOVES: Moves = ['F', "F'", 'R', "R'", 'L', "L'", 'U', "U'"]

/** All ways to one more petal with this number of turns */
function* petalWays(state: State, goal: number, depth: number, last?: Move): Generator<Move[], void> {
  if (flowerScore(state) >= goal) {
    yield []
    return
  }
  if (depth === 0) {
    return
  }
  for (const move of FLOWER_MOVES) {
    if (last && move === inverse(last)) {
      continue
    }
    for (const rest of petalWays(apply(state, [move]), goal, depth - 1, move)) {
      yield [move, ...rest]
    }
  }
}

const isTopTurn = (move: Move | undefined) => move === 'U' || move === "U'"

/** Splits the moves wherever turns of the top meet other turns. */
function splitAtTopTurns(moves: Moves) {
  const runs: Move[][] = []
  moves.forEach((move, i) => {
    if (i > 0 && isTopTurn(move) === isTopTurn(moves[i - 1])) {
      runs.at(-1)!.push(move)
    } else {
      runs.push([move])
    }
  })
  return runs
}

const isPetalOnTop = (state: State, slot: Slot) => isOneOf(TOP_EDGES, slot) && isPetal(state, slot)
const isLeafPlaced = (state: State, leaf: Piece) => {
  const slot = findPiece(state, leaf)
  return isPetalOnTop(state, slot) || slotDone(state, slot)
}

function leafText(state: State, leaf: Piece) {
  const slot = findPiece(state, leaf)
  if (isOneOf(MIDDLE_EDGES, slot)) {
    return 'petalMiddle'
  }
  return isPetal(state, slot) ? 'petalBottom' : 'petalSide'
}

/** Whether the turns take the leaf where its text says */
function isLeafTextTrue({ text, moves, piece }: Step, state: State) {
  const after = apply(state, moves)
  const slot = findPiece(after, piece)
  return isPetalOnTop(after, slot) || (text === 'petalSide' && isOneOf(MIDDLE_EDGES, slot))
}

/** Whether a petal gets lost when the next moves come without turning the top first */
function isPetalInTheWay(state: State, nextMoves: Moves) {
  const after = apply(state, nextMoves)
  return TOP_EDGES.filter((slot) => isPetal(state, slot)).some((slot) => !isLeafPlaced(after, colorsOf(state, slot)))
}

/**
 * The steps of a way to one more petal, and whether all of their texts are true.
 * The same leaf glows until it is in place.
 * Sometimes it pushes another one down, which then glows until it is back.
 * Nothing glows while the top makes room, because the leaf in the way is a different one.
 */
function petalSteps(start: State, moves: Moves) {
  const end = apply(start, moves)
  const leaves = BOTTOM_EDGES.map((slot) => homeColors(start, slot))
  const steps: Step[] = []
  let state = start
  let piece: Piece | undefined
  let isTrue = true
  const runs = splitAtTopTurns(moves)
  for (const [i, run] of runs.entries()) {
    if (!piece || isLeafPlaced(state, piece)) {
      const missing = leaves.filter((leaf) => !isLeafPlaced(state, leaf))
      piece = missing.find((leaf) => isLeafPlaced(end, leaf))
    }
    const makesRoom = isTopTurn(run[0])
    const step: Step = makesRoom
      ? { text: 'petalRoom', moves: run, piece: [] }
      : { text: leafText(state, piece!), moves: run, piece: piece! }
    isTrue &&= makesRoom ? isPetalInTheWay(state, runs.slice(i + 1).flat()) : isLeafTextTrue(step, state)
    steps.push(step)
    state = apply(state, run)
  }
  return { steps, isTrue }
}

/**
 * The shortest way to one more petal, without losing the others.
 * Among equally short ways, the first with true texts wins.
 */
function findPetal(state: State): { hold: Moves; steps: Step[] } {
  const goal = flowerScore(state) + 1
  for (let depth = 1; depth <= 7; depth++) {
    let shortest: ReturnType<typeof findPetal> | null = null
    for (const hold of TURNS.filter((turns) => turns.length < depth)) {
      const start = apply(state, hold)
      for (const moves of petalWays(start, goal, depth - hold.length)) {
        const { steps, isTrue } = petalSteps(start, moves)
        if (isTrue) {
          return { hold, steps }
        }
        shortest ??= { hold, steps }
      }
    }
    if (shortest) {
      return shortest
    }
  }
  throw new Error('No petal found')
}

function addPetal(plan: Plan) {
  const { hold, steps } = findPetal(plan.state)
  plan.add('holdPetal', hold, steps.find(({ piece }) => piece.length)!.piece)
  for (const { text, moves, piece } of steps) {
    plan.add(text, moves, piece)
  }
}

function addCross(plan: Plan) {
  const hold = firstThat(plan.state, TURNS, (s) => !slotDone(s, EDGE_DF))!
  const next = apply(plan.state, hold)
  const piece: Piece = ['w', center(next, F)]
  plan.add('crossHold', hold, piece)
  plan.add(
    'crossMatch',
    firstThat(next, TOP_TURNS, (s) => sameColors(colorsOf(s, EDGE_UF), piece))!,
    piece,
  )
  plan.add('crossDown', ['F', 'F'], piece)
}

function addCorner(plan: Plan) {
  const found = holdAndTurn(plan.state, TOP_TURNS, (s) =>
    sameColors(colorsOf(s, CORNER_UFR), homeColors(s, CORNER_DFR)),
  )
  if (!found) {
    const hold = firstThat(plan.state, TURNS, (s) => !slotDone(s, CORNER_DFR) && colorsOf(s, CORNER_DFR).includes('w'))!
    const piece = colorsOf(apply(plan.state, hold), CORNER_DFR)
    plan.add('cornerStuckHold', hold, piece)
    plan.add('cornerStuck', TRICKS.lift, piece)
    return
  }
  const start = apply(plan.state, [...found.hold, ...found.turn])
  const piece = colorsOf(start, CORNER_UFR)
  plan.add('cornerHold', found.hold, piece)
  plan.add('cornerAbove', found.turn, piece)
  plan.addLifts('cornerLift', piece, (s) => slotDone(s, CORNER_DFR))
}

function addMiddle(plan: Plan) {
  const fits = (s: State) => s[EDGE_UF[1]] === center(s, F) && [center(s, R), center(s, L)].includes(s[EDGE_UF[0]]!)
  const found = holdAndTurn(plan.state, TOP_TURNS, fits)
  if (!found) {
    const hold = firstThat(plan.state, TURNS, (s) => !slotDone(s, EDGE_FR) && !colorsOf(s, EDGE_FR).includes('y'))!
    const piece = colorsOf(apply(plan.state, hold), EDGE_FR)
    plan.add('edgeStuckHold', hold, piece)
    plan.addChange('edgeStuck', 'changeRight', piece)
    return
  }
  const start = apply(plan.state, [...found.hold, ...found.turn])
  const piece = colorsOf(start, EDGE_UF)
  plan.add('edgeHold', found.hold, piece)
  plan.add('edgeMatch', found.turn, piece)
  if (start[EDGE_UF[0]] === center(start, R)) {
    plan.addChange('runUpLeft', 'changeRight', piece)
  } else {
    plan.addChange('runUpRight', 'changeLeft', piece)
  }
}

function addYellowCross(plan: Plan) {
  const yellow = (s: State, [top]: readonly [number, number]) => s[top] === 'y'
  const count = TOP_EDGES.filter((slot) => yellow(plan.state, slot)).length
  if (count === 0) {
    plan.add('doorDot', TRICKS.door)
    return
  }
  const isBar = yellow(plan.state, EDGE_UR) === yellow(plan.state, EDGE_UL)
  const held = (s: State) => yellow(s, EDGE_UL) && yellow(s, isBar ? EDGE_UR : EDGE_UB)
  plan.add(isBar ? 'barTurn' : 'hookTurn', firstThat(plan.state, TOP_TURNS, held)!)
  plan.add(isBar ? 'doorBar' : 'doorHook', TRICKS.door)
}

function addCarousel(plan: Plan) {
  const all = firstThat(plan.state, TOP_TURNS, allDone(TOP_EDGES))
  if (all) {
    plan.add('topFinish', all)
    return
  }
  const neighbours = holdAndTurn(plan.state, TOP_TURNS, (s) => slotDone(s, EDGE_UB) && slotDone(s, EDGE_UR))
  if (neighbours) {
    // Turning the top and turning the whole cube around the same axis work in any order.
    plan.add('carouselMatch', neighbours.turn)
    plan.add('carouselHold', neighbours.hold)
    plan.add('carousel', TRICKS.carousel)
    return
  }
  plan.add('carouselOpposite', TRICKS.carousel)
}

function addSwap(plan: Plan) {
  const hold = firstThat(plan.state, TURNS, (s) => isCornerHome(s, CORNER_UFR))
  if (!hold) {
    plan.add('swapNone', TRICKS.swap)
    return
  }
  const piece = colorsOf(apply(plan.state, hold), CORNER_UFR)
  plan.add('swapHold', hold, piece)
  plan.add('swap', TRICKS.swap, piece)
}

function addHeadstand(plan: Plan) {
  if (!isUpsideDown(plan.state)) {
    plan.add('yellowTop', toYellowTop(plan.state))
    plan.add('headstand', ['x2'])
  }
  const hold = firstThat(plan.state, TURNS, (s) => s[CORNER_DFR[0]] !== 'y')!
  plan.add('twistHold', hold, colorsOf(apply(plan.state, hold), CORNER_DFR))
  for (let corner = 0; corner < 4; corner++) {
    const turn = firstThat(plan.state, BOTTOM_TURNS, (s) => s[CORNER_DFR[0]] !== 'y')
    if (!turn) {
      break
    }
    const piece = colorsOf(apply(plan.state, turn), CORNER_DFR)
    plan.add('twistNext', turn, piece)
    plan.addLifts('twistLift', piece, (s) => s[CORNER_DFR[0]] === 'y')
  }
  plan.add('twistFinish', firstThat(plan.state, BOTTOM_TURNS, isSolved)!)
}

/**
 * The next few steps.
 * Returns null when the cube is solved.
 */
export function nextPlan(state: State): StagePlan | null {
  const stage = stagesDone(state)
  if (stage === STAGE_COUNT) {
    return null
  }
  const plan = new Plan(state)
  if (stage < STAGE_COUNT - 1) {
    plan.add('yellowTop', toYellowTop(state))
  }
  STAGES[stage]!.addSteps(plan)
  return { stage, steps: plan.steps }
}

/**
 * The whole way to a solved cube.
 * Only for tests and for preparing exercises.
 */
export function solve(state: State, untilStage = STAGE_COUNT) {
  const steps: Step[] = []
  while (stagesDone(state) < untilStage) {
    const plan = nextPlan(state)!
    steps.push(...plan.steps)
    state = apply(
      state,
      plan.steps.flatMap((step) => step.moves),
    )
    if (steps.length > 400) {
      throw new Error('No way home')
    }
  }
  return { steps, state }
}
