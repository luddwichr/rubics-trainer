// Cubes that several tests use.

import { SOLVED, apply, scramble } from '../src/app/cube.ts'
import { exerciseFor } from '../src/app/lessons.ts'
import { nextPlan, stagesDone } from '../src/app/solver.ts'

/** Same numbers on every run, so a failure can be repeated. */
export function seededRandom(seed: number) {
  let last = seed
  return () => {
    last = (last * 1664525 + 1013904223) % 4294967296
    return last / 4294967296
  }
}

export const scrambled = (seed: number) => apply(SOLVED, scramble(25, seededRandom(seed)))

/** The cube of an exercise, the same one on every call */
export function seededExercise(stage: number) {
  const random = seededRandom(1)
  return exerciseFor(stage, () => scramble(25, random))
}

/** The cube of an exercise shortly before its end, so that only the moves of the last plan are left */
export function almostDone(station: number) {
  let state = seededExercise(station - 1)
  for (;;) {
    const after = apply(
      state,
      nextPlan(state)!.steps.flatMap(({ moves }) => moves),
    )
    if (stagesDone(after) >= station) {
      return state
    }
    state = after
  }
}

export const MIXED = apply(SOLVED, "R U F' L D' B R' U' F L' D B'")

/** The move U solves it. */
export const ONE_TURN_LEFT = apply(SOLVED, "U'")

/** The flower and the white cross are done, and the lift comes next. */
export const LIFT_STATION = apply(SOLVED, "R U R' U'")

/** The move R' finishes the flower. */
export const FLOWER_ONE_TURN_AWAY = apply(
  exerciseFor(1, () => ['R', 'U', 'F']),
  'R',
)
