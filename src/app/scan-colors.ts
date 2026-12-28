// Turns the measured colors of the sides into the six colors of the cube.
// Light, shadow and camera change every color, so nothing is fixed: the middle of each side shows how its color looks
// today, and no color appears more than nine times.

import { COLORS, FACES, center, findProblem, isRealCube, sideOf, vector } from './cube.ts'
import type { Color, State, Vector } from './cube.ts'

/** Red, green and blue, from 0 to 255 */
export type Rgb = Vector
/** Brightness and two values for the color, in distances that match what people see */
type Lab = Vector

// The picture of a side is made small before it is measured.
// Pixels per sticker, and the spot in its middle that counts:
const CELL = 30
const SPOT = 12
const MARGIN = (CELL - SPOT) / 2
export const PICTURE_SIZE = CELL * 3

const TYPICAL: Record<Color, Rgb> = {
  y: [225, 205, 45],
  w: [215, 215, 215],
  g: [35, 150, 80],
  o: [240, 120, 40],
  b: [30, 85, 175],
  r: [185, 35, 45],
}

function toLab(rgb: Rgb): Lab {
  const [r, g, b] = vector((channel) => {
    const c = rgb[channel] / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

// Brightness depends on the light more than on the sticker, so it counts less.
const distance = (a: Lab, b: Lab) => Math.hypot((a[0] - b[0]) * 0.45, a[1] - b[1], a[2] - b[2])
const mix = (a: Lab, b: Lab, t: number) => vector((i) => a[i] + (b[i] - a[i]) * t)

const average = (labs: readonly Lab[]) => vector((i) => labs.reduce((sum, lab) => sum + lab[i] / labs.length, 0))

const perColor = <T>(valueOf: (color: Color) => T): Record<Color, T> => ({
  y: valueOf('y'),
  w: valueOf('w'),
  g: valueOf('g'),
  o: valueOf('o'),
  b: valueOf('b'),
  r: valueOf('r'),
})
const TYPICAL_LAB = perColor((color) => toLab(TYPICAL[color]))

const median = (values: readonly number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!

/**
 * The colors [r, g, b] of the nine stickers in the small picture of a side.
 * Data: its pixels, four values for each
 */
export function measureStickers(data: ArrayLike<number>): Rgb[] {
  return Array.from({ length: 9 }, (_, i) => {
    const left = (i % 3) * CELL + MARGIN
    const top = Math.floor(i / 3) * CELL + MARGIN
    const pixels = Array.from(
      { length: SPOT ** 2 },
      (_, p) => (top + Math.floor(p / SPOT)) * PICTURE_SIZE + left + (p % SPOT),
    )
    return vector((channel) => median(pixels.map((pixel) => data[pixel * 4 + channel]!)))
  })
}

/** A quick guess for a single color, for the live picture. */
export function guessColor(rgb: Rgb) {
  const lab = toLab(rgb)
  const far = (c: Color) => distance(lab, TYPICAL_LAB[c])
  return COLORS.reduce((best, c) => (far(c) < far(best) ? c : best))
}

/** How badly each color fits each sticker, by the index of the sticker and of the color */
type Cost = readonly (readonly number[])[]

/** The stickers that get a color, and how often each color may still be given */
interface Task {
  open: readonly number[]
  free: readonly number[]
  cost: Cost
}

/**
 * Takes the best matches first, until every color is used up.
 * Returns the index of the color for each sticker, or -1 for those that are not open.
 */
function firstChoice({ open, free, cost }: Task) {
  const result = cost.map(() => -1)
  const left = [...free]
  const pairs = open
    .flatMap((i) => COLORS.map((_, c) => ({ i, c })))
    .toSorted((a, b) => cost[a.i]![a.c]! - cost[b.i]![b.c]!)
  for (const { i, c } of pairs) {
    if (result[i] === -1 && left[c]! > 0) {
      result[i] = c
      left[c]!--
    }
  }
  return result
}

/** Swaps the colors of two stickers as long as that fits better. */
function improveBySwapping(choice: readonly number[], { open, cost }: Task) {
  const result = [...choice]
  let better = true
  while (better) {
    better = false
    for (const i of open) {
      for (const j of open) {
        const [a, b] = [result[i]!, result[j]!]
        if (cost[i]![b]! + cost[j]![a]! < cost[i]![a]! + cost[j]![b]! - 1e-6) {
          result[i] = b
          result[j] = a
          better = true
        }
      }
    }
  }
  return result
}

const isMiddle = (i: number) => i % 9 === 4

/** How many more stickers can get each color. None, if the user has painted a color too often. */
const freeColors = (known: State) => COLORS.map((color) => Math.max(0, 9 - known.filter((c) => c === color).length))

/**
 * Gives every measured sticker a color, and none of the colors more than nine times.
 * Samples: the measured colors in the order of the stickers, null where there is no photo.
 * Known: the middles and what the user has painted, which stay as they are, and "x" for all others.
 */
export function readColors(samples: readonly (Rgb | null)[], known: State): State {
  const labs = samples.map((rgb) => rgb && toLab(rgb))
  const open = [...known.keys()].filter((i) => known[i] === 'x' && labs[i])
  const free = freeColors(known)
  const centers = FACES.map((face) => center(known, face))
  let references = perColor((color) => {
    const typical = TYPICAL_LAB[color]
    const middle = labs[centers.indexOf(color) * 9 + 4]
    // Many cubes have a logo on the white middle, so its color says little.
    return color === 'w' || !middle ? typical : mix(typical, middle, 0.75)
  })
  let result = known
  for (let round = 0; round < 5; round++) {
    const cost = labs.map((lab) => (lab ? COLORS.map((c) => distance(lab, references[c])) : []))
    const task = { open, free, cost }
    const choice = improveBySwapping(firstChoice(task), task)
    result = known.map((color, i) => COLORS[choice[i]!] ?? color)
    const isTypical = (i: number) => known[i] === 'x' || (isMiddle(i) && known[i] !== 'w')
    references = perColor((color) => {
      const own = labs.filter((lab, i): lab is Lab => lab !== null && result[i] === color && isTypical(i))
      return own.length ? average(own) : references[color]
    })
  }
  return result
}

const TURNED = [6, 3, 0, 7, 4, 1, 8, 5, 2]
/** A side after some quarter turns clockwise */
export function tiltSide<T>(side: readonly T[], turns: number) {
  let result = side
  for (let i = 0; i < turns; i++) {
    result = TURNED.map((k) => result[k]!)
  }
  return result
}

const UPRIGHT = [0, 0, 0, 0, 0, 0]

/** Every way to tilt the sides that may turn, as quarter turns per side, with the fewest tilted sides first */
function allTilts(canTurn: (face: number) => boolean) {
  const tilts = Array.from({ length: 4 ** 6 }, (_, n) => FACES.map((face) => Math.floor(n / 4 ** face) % 4))
  const tilted = (tilt: readonly number[]) => tilt.filter(Boolean).length
  return tilts
    .filter((tilt) => tilt.every((turns, face) => !turns || canTurn(face)))
    .toSorted((a, b) => tilted(a) - tilted(b))
}

/**
 * Users easily tilt a side by a quarter turn while they show it.
 * If the cube is impossible as it was shown, this finds the way with the fewest tilted sides that makes a real cube.
 * Returns the quarter turns for each side, which are all 0 if nothing helps or nothing is wrong.
 */
export function findTilts(state: State, canTurn: (face: number) => boolean = () => true): readonly number[] {
  const problem = findProblem(state)
  // Turning a side never changes how many stickers of a color there are.
  if (!problem || problem.kind === 'empty' || problem.kind === 'count') {
    return UPRIGHT
  }
  const sides = FACES.map((face) => [0, 1, 2, 3].map((turns) => tiltSide(sideOf(state, face), turns)))
  const isReal = (tilt: readonly number[]) => isRealCube(tilt.flatMap((turns, face) => sides[face]![turns]!))
  return allTilts(canTurn).find(isReal) ?? UPRIGHT
}
