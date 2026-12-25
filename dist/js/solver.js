// Finds the way home, the way the user does it: eight stages, one simple rule per stage, yellow on top until the end.
// The answer is a plan: a list of steps, each with a key for its text (texts.js), the moves, and the piece to look at.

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
} from './cube.js'

const LIFT_RIGHT = parse("R U R' U'")
const LIFT_LEFT = parse("L' U' L U")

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
}
export const TRICKS = Object.fromEntries(Object.entries(TRICK_PARTS).map(([trick, parts]) => [trick, parts.flat()]))

/** What the mouse says for the parts of a change after the first one */
const CHANGE_TEXTS = {
  changeRight: ['rideRight', 'changeToLeft', 'rideLeft'],
  changeLeft: ['rideLeft', 'changeToRight', 'rideRight'],
}

const TURNS = [[], ['y'], ["y'"], ['y', 'y']]
const TOP_TURNS = [[], ['U'], ["U'"], ['U', 'U']]
const BOTTOM_TURNS = [[], ['D'], ["D'"], ['D', 'D']]

const BOTTOM_EDGES = EDGES.slice(4, 8)
const MIDDLE_EDGES = EDGES.slice(8, 12)
const TOP_EDGES = EDGES.slice(0, 4)
const BOTTOM_CORNERS = CORNERS.slice(4, 8)
const TOP_CORNERS = CORNERS.slice(0, 4)
const [EDGE_UR, EDGE_UF, EDGE_UL, EDGE_UB] = TOP_EDGES
const EDGE_DF = BOTTOM_EDGES[1]
const EDGE_FR = MIDDLE_EDGES[0]
const CORNER_UFR = TOP_CORNERS[0]
const CORNER_DFR = BOTTOM_CORNERS[0]

const homeColors = (state, slot) => slot.map((i) => homeColor(state, i))

/** Whole turns that bring yellow to the top. */
function toYellowTop(state) {
  const face = FACES.find((f) => center(state, f) === 'y')
  return { [U]: [], [R]: ["z'"], [F]: ['x'], [D]: ['x2'], [L]: ['z'], [B]: ["x'"] }[face]
}

const isUpsideDown = (state) => center(state, D) === 'y'

const isPetal = (state, slot) => state[slot[0]] === 'w'
/** White edges that are petals, or already further along in their place at the bottom */
const flowerScore = (state) =>
  TOP_EDGES.filter((slot) => isPetal(state, slot)).length + BOTTOM_EDGES.filter((slot) => slotDone(state, slot)).length
const allDone = (slots) => (state) => slots.every((slot) => slotDone(state, slot))
const cornerHome = (state, slot) => sameColors(colorsOf(state, slot), homeColors(state, slot))

const STAGE_DONE = [
  (s) => flowerScore(s) === 4,
  allDone(BOTTOM_EDGES),
  allDone(BOTTOM_CORNERS),
  allDone(MIDDLE_EDGES),
  (s) => TOP_EDGES.every(([top]) => s[top] === 'y'),
  allDone(TOP_EDGES),
  (s) => TOP_CORNERS.every((slot) => cornerHome(s, slot)),
  isSolved,
]
export const STAGE_COUNT = STAGE_DONE.length

/** How many stages are done, from 0 to 8, however the cube is held. */
export function stagesDone(state) {
  const upright = apply(state, toYellowTop(state))
  const open = STAGE_DONE.findIndex((done) => !done(upright))
  return open < 0 ? STAGE_COUNT : open
}

/** Collects steps while it keeps track of how the cube looks after them. */
class Plan {
  steps = []
  constructor(state) {
    this.state = state
  }
  add(text, moves, piece = []) {
    if (!moves.length) {
      return
    }
    this.steps.push({ text, moves, piece })
    this.state = apply(this.state, moves)
  }
  /** Rides the lift until the check holds. */
  addLifts(text, piece, check) {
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
  addShortcut(first, count) {
    if (count > 3) {
      const { piece } = this.steps[first]
      const texts = ['liftBack', 'liftBackAgain'].slice(0, 6 - count)
      const steps = texts.map((text) => ({ text, moves: TRICKS.liftBack, piece }))
      this.steps[first].shortcut = { steps, replaces: count }
    }
  }
  /** Rides both lifts, with a step for each part. */
  addChange(text, trick, piece) {
    const texts = [text, ...CHANGE_TEXTS[trick]]
    TRICK_PARTS[trick].forEach((moves, i) => this.add(texts[i], moves, piece))
  }
}

/** The first of the given move lists after which the check holds. */
const firstThat = (state, options, check) => options.find((moves) => check(apply(state, moves)))

/** The cheapest pair: turn the whole cube, then turn one layer, until the check holds. */
function holdAndTurn(state, layerTurns, check) {
  const options = TURNS.flatMap((hold) => layerTurns.map((turn) => ({ hold, turn }))).toSorted(
    (a, b) => a.hold.length + a.turn.length - b.hold.length - b.turn.length,
  )
  return options.find(({ hold, turn }) => check(apply(apply(state, hold), turn)))
}

// Only turns that are easy to see from the front
const FLOWER_MOVES = ['F', "F'", 'R', "R'", 'L', "L'", 'U', "U'"]

/** All ways to one more petal with this number of turns */
function* petalWays(state, goal, depth, last = '') {
  if (flowerScore(state) >= goal) {
    yield []
    return
  }
  if (depth === 0) {
    return
  }
  for (const move of FLOWER_MOVES) {
    if (move === inverse(last)) {
      continue
    }
    for (const rest of petalWays(apply(state, [move]), goal, depth - 1, move)) {
      yield [move, ...rest]
    }
  }
}

const isTopTurn = (move) => move === 'U' || move === "U'"

/** Splits the moves wherever turns of the top meet other turns. */
function splitAtTopTurns(moves) {
  const runs = []
  moves.forEach((move, i) => {
    if (i > 0 && isTopTurn(move) === isTopTurn(moves[i - 1])) {
      runs.at(-1).push(move)
    } else {
      runs.push([move])
    }
  })
  return runs
}

const isPetalOnTop = (state, slot) => TOP_EDGES.includes(slot) && isPetal(state, slot)
const isLeafPlaced = (state, leaf) => {
  const slot = findPiece(state, leaf)
  return isPetalOnTop(state, slot) || slotDone(state, slot)
}

function leafText(state, leaf) {
  const slot = findPiece(state, leaf)
  if (MIDDLE_EDGES.includes(slot)) {
    return 'petalMiddle'
  }
  return isPetal(state, slot) ? 'petalBottom' : 'petalSide'
}

/** Whether the turns take the leaf where its text says */
function isLeafTextTrue({ text, moves, piece }, state) {
  const after = apply(state, moves)
  const slot = findPiece(after, piece)
  return isPetalOnTop(after, slot) || (text === 'petalSide' && MIDDLE_EDGES.includes(slot))
}

/** Whether a petal gets lost when the next moves come without turning the top first */
function isPetalInTheWay(state, nextMoves) {
  const after = apply(state, nextMoves)
  return TOP_EDGES.filter((slot) => isPetal(state, slot)).some((slot) => !isLeafPlaced(after, colorsOf(state, slot)))
}

/**
 * The steps of a way to one more petal, and whether all of their texts are true.
 * The same leaf glows until it is in place.
 * Sometimes it pushes another one down, which then glows until it is back.
 * Nothing glows while the top makes room, because the leaf in the way is a different one.
 */
function petalSteps(start, moves) {
  const end = apply(start, moves)
  const leaves = BOTTOM_EDGES.map((slot) => homeColors(start, slot))
  const steps = []
  let state = start
  let piece = null
  let isTrue = true
  const runs = splitAtTopTurns(moves)
  for (const [i, run] of runs.entries()) {
    if (!piece || isLeafPlaced(state, piece)) {
      const missing = leaves.filter((leaf) => !isLeafPlaced(state, leaf))
      piece = missing.find((leaf) => isLeafPlaced(end, leaf))
    }
    const makesRoom = isTopTurn(run[0])
    const step = { text: makesRoom ? 'petalRoom' : leafText(state, piece), moves: run, piece: makesRoom ? [] : piece }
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
function findPetal(state) {
  const goal = flowerScore(state) + 1
  for (let depth = 1; depth <= 7; depth++) {
    let shortest = null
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

function addPetal(plan) {
  const { hold, steps } = findPetal(plan.state)
  plan.add('holdPetal', hold, steps.find(({ piece }) => piece.length).piece)
  for (const { text, moves, piece } of steps) {
    plan.add(text, moves, piece)
  }
}

function addCross(plan) {
  const hold = firstThat(plan.state, TURNS, (s) => !slotDone(s, EDGE_DF))
  const next = apply(plan.state, hold)
  const piece = ['w', center(next, F)]
  plan.add('crossHold', hold, piece)
  plan.add(
    'crossMatch',
    firstThat(next, TOP_TURNS, (s) => sameColors(colorsOf(s, EDGE_UF), piece)),
    piece,
  )
  plan.add('crossDown', ['F', 'F'], piece)
}

function addCorner(plan) {
  const found = holdAndTurn(plan.state, TOP_TURNS, (s) =>
    sameColors(colorsOf(s, CORNER_UFR), homeColors(s, CORNER_DFR)),
  )
  if (!found) {
    const hold = firstThat(plan.state, TURNS, (s) => !slotDone(s, CORNER_DFR) && colorsOf(s, CORNER_DFR).includes('w'))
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

function addMiddle(plan) {
  const fits = (s) => s[EDGE_UF[1]] === center(s, F) && [center(s, R), center(s, L)].includes(s[EDGE_UF[0]])
  const found = holdAndTurn(plan.state, TOP_TURNS, fits)
  if (!found) {
    const hold = firstThat(plan.state, TURNS, (s) => !slotDone(s, EDGE_FR) && !colorsOf(s, EDGE_FR).includes('y'))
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

function addYellowCross(plan) {
  const yellow = (s, slot) => s[slot[0]] === 'y'
  const count = TOP_EDGES.filter((slot) => yellow(plan.state, slot)).length
  if (count === 0) {
    plan.add('doorDot', TRICKS.door)
    return
  }
  const isBar = yellow(plan.state, EDGE_UR) === yellow(plan.state, EDGE_UL)
  const held = (s) => yellow(s, EDGE_UL) && yellow(s, isBar ? EDGE_UR : EDGE_UB)
  plan.add(isBar ? 'barTurn' : 'hookTurn', firstThat(plan.state, TOP_TURNS, held))
  plan.add(isBar ? 'doorBar' : 'doorHook', TRICKS.door)
}

function addCarousel(plan) {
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

function addSwap(plan) {
  const hold = firstThat(plan.state, TURNS, (s) => cornerHome(s, CORNER_UFR))
  if (!hold) {
    plan.add('swapNone', TRICKS.swap)
    return
  }
  const piece = colorsOf(apply(plan.state, hold), CORNER_UFR)
  plan.add('swapHold', hold, piece)
  plan.add('swap', TRICKS.swap, piece)
}

function addHeadstand(plan) {
  if (!isUpsideDown(plan.state)) {
    plan.add('yellowTop', toYellowTop(plan.state))
    plan.add('headstand', ['x2'])
  }
  const hold = firstThat(plan.state, TURNS, (s) => s[CORNER_DFR[0]] !== 'y')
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
  plan.add('twistFinish', firstThat(plan.state, BOTTOM_TURNS, isSolved))
}

const STAGE_PLANS = [addPetal, addCross, addCorner, addMiddle, addYellowCross, addCarousel, addSwap, addHeadstand]

/**
 * The next few steps: up to where one piece has found its place, or one trick is done.
 * Returns { stage, steps }, or null when the cube is solved.
 */
export function nextPlan(state) {
  const stage = stagesDone(state)
  if (stage === STAGE_COUNT) {
    return null
  }
  const plan = new Plan(state)
  if (stage < STAGE_COUNT - 1) {
    plan.add('yellowTop', toYellowTop(state))
  }
  STAGE_PLANS[stage](plan)
  return { stage, steps: plan.steps }
}

/**
 * The whole way to a solved cube.
 * Only for tests and for preparing exercises.
 */
export function solve(state, untilStage = STAGE_COUNT) {
  const steps = []
  while (stagesDone(state) < untilStage) {
    const plan = nextPlan(state)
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
