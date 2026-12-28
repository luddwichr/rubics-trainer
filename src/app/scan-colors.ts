// Turns 54 measured colors into the six colors of the cube.
// Light, shadow and camera change every color, so nothing is fixed: the middle of each side shows how its color looks
// today, and every color appears exactly nine times.

import { COLORS, FACES, findProblem, findWrongPieces, vector } from './cube.ts'
import type { Color, Vector } from './cube.ts'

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

// The middles are known, all others are still open.
const OPEN = Array.from({ length: 54 }, (_, i) => i).filter((i) => i % 9 !== 4)

/** How badly each color fits each sticker, by the index of the sticker and of the color */
type Cost = readonly (readonly number[])[]

/**
 * Takes the best matches first, until every color is used up.
 * Returns the index of the color for each sticker.
 */
function firstChoice(cost: Cost, centers: readonly Color[]) {
  const result = Array.from({ length: 54 }, () => -1)
  const free = COLORS.map(() => 8)
  centers.forEach((color, face) => {
    result[face * 9 + 4] = COLORS.indexOf(color)
  })
  const pairs = OPEN.flatMap((i) => COLORS.map((_, c) => ({ i, c }))).toSorted(
    (a, b) => cost[a.i]![a.c]! - cost[b.i]![b.c]!,
  )
  for (const { i, c } of pairs) {
    if (result[i] === -1 && free[c]! > 0) {
      result[i] = c
      free[c]!--
    }
  }
  return result
}

/** Swaps the colors of two stickers as long as that fits better. */
function improveBySwapping(choice: readonly number[], cost: Cost) {
  const result = [...choice]
  let better = true
  while (better) {
    better = false
    for (const i of OPEN) {
      for (const j of OPEN) {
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

/** Gives every measured color a color of the cube, nine of each, so that everything fits best together. */
function assign(labs: readonly Lab[], references: Record<Color, Lab>, centers: readonly Color[]) {
  const cost = labs.map((lab) => COLORS.map((c) => distance(lab, references[c])))
  return improveBySwapping(firstChoice(cost, centers), cost)
}

/**
 * Samples: 54 colors in the order of the stickers.
 * The user shows the sides one after the other, so the color in the middle of each is known.
 */
export function readColors(samples: readonly Rgb[], centers: readonly Color[]) {
  const labs = samples.map(toLab)
  let references = perColor((color) => {
    const typical = TYPICAL_LAB[color]
    // Many cubes have a logo on the white middle, so its color says little.
    return color === 'w' ? typical : mix(typical, labs[centers.indexOf(color) * 9 + 4]!, 0.75)
  })
  let result: Color[] = []
  for (let round = 0; round < 5; round++) {
    result = assign(labs, references, centers).map((c) => COLORS[c]!)
    references = perColor((color) => {
      const own = labs.filter((_, i) => result[i] === color && !(color === 'w' && i % 9 === 4))
      return vector((k) => own.reduce((sum, lab) => sum + lab[k] / own.length, 0))
    })
  }
  return result
}

const TURNED = [6, 3, 0, 7, 4, 1, 8, 5, 2]
const quarterTurned = (side: readonly Color[]) => TURNED.map((i) => side[i]!)

/** Every way to tilt the six sides, as quarter turns per side, with the fewest tilted sides first */
function allTilts() {
  const tilts = Array.from({ length: 4 ** 6 }, (_, n) => FACES.map((face) => Math.floor(n / 4 ** face) % 4))
  const tilted = (tilt: readonly number[]) => tilt.filter(Boolean).length
  return tilts.toSorted((a, b) => tilted(a) - tilted(b))
}

/**
 * Users easily tilt a side by a quarter turn while they show it.
 * If the cube is impossible as it was shown, this finds the way with the fewest tilted sides that makes a real cube.
 * Otherwise it returns the state unchanged.
 */
export function straighten(state: readonly Color[]) {
  const problem = findProblem(state)
  // Turning a side never changes how many stickers of a color there are.
  if (!problem || problem.kind === 'empty' || problem.kind === 'count') {
    return state
  }
  const sides = Array.from({ length: 6 }, (_, f) => {
    const versions = [state.slice(f * 9, f * 9 + 9)]
    for (let i = 0; i < 3; i++) {
      versions.push(quarterTurned(versions[i]!))
    }
    return versions
  })
  for (const choice of allTilts()) {
    const candidate = choice.flatMap((turn, f) => sides[f]![turn]!)
    if (!findWrongPieces(candidate)) {
      return candidate
    }
  }
  return state
}
