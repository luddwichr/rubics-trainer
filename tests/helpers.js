import { SOLVED, apply, scramble } from '../dist/js/cube.js'

/** Same numbers on every run, so a failure can be repeated. */
export function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

export const scrambled = (seed) => apply(SOLVED, scramble(25, seededRandom(seed)))
