// Measured colors of cubes, for tests without a camera.

import { faceOf, vector } from '../src/app/cube.ts'
import type { Color } from '../src/app/cube.ts'
import type { Rgb } from '../src/app/scan-colors.ts'

export const STICKER_COLORS: Record<Color, Rgb> = {
  y: [240, 215, 40],
  w: [235, 235, 230],
  g: [30, 160, 75],
  o: [250, 125, 35],
  b: [25, 80, 190],
  r: [190, 30, 45],
}

export interface Light {
  warmth?: number
  noise?: number
  brightest?: number
}
export const DARK_ROOM: Light = { brightest: 0.25, noise: 10 }

/** Photographs a cube: each side in its own light, with some noise on every sticker. */
export function photograph(
  state: readonly Color[],
  random: () => number,
  { warmth = 0, noise = 14, brightest = 1 }: Light = {},
): Rgb[] {
  const brightness = Array.from({ length: 6 }, () => brightest * (0.65 + random() * 0.35))
  return state.map((c, i) => {
    const light = brightness[faceOf(i)]!
    const tint: Rgb = [1 + warmth, 1, 1 - warmth]
    return vector((k) => Math.max(0, Math.min(255, STICKER_COLORS[c][k] * light * tint[k] + (random() - 0.5) * noise)))
  })
}
