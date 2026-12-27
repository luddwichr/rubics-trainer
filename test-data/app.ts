// The parts of the app that the tests need, with types.
// The modules have no page access, so they work in the test process.

// @ts-expect-error The app is plain JavaScript without types.
import { CLIPS as clips } from '../dist/js/clips.js'
// @ts-expect-error The app is plain JavaScript without types.
import * as cube from '../dist/js/cube.js'
// @ts-expect-error The app is plain JavaScript without types.
import { exerciseFor as makeExercise } from '../dist/js/lessons.js'
// @ts-expect-error The app is plain JavaScript without types.
import * as solver from '../dist/js/solver.js'
// @ts-expect-error The app is plain JavaScript without types.
import { RAVEN_TEXTS as ravenTexts, SAY as say } from '../dist/js/texts.js'

export type Color = 'y' | 'w' | 'g' | 'o' | 'b' | 'r'
/** The colors of all 54 stickers, side by side */
export type State = Color[]
export interface Plan {
  stage: number
  steps: { text: string; moves: string[] }[]
}

export const SOLVED: State = cube.SOLVED
/** The numbers of the sides in a state */
export const SIDES: Record<'U' | 'R' | 'F' | 'D' | 'L' | 'B', number> = cube
export const apply: (state: State, moves: string | string[]) => State = cube.apply
export const scramble: (length: number, random: () => number) => string[] = cube.scramble

export const exerciseFor: (stage: number, scramble: () => string[]) => State = makeExercise

export const nextPlan: (state: State) => Plan = solver.nextPlan
export const solve: (state: State, goal: number) => Pick<Plan, 'steps'> = solver.solve
export const stagesDone: (state: State) => number = solver.stagesDone

export const RAVEN_TEXTS: string[] = ravenTexts
export const SAY: Record<'hello' | 'journeyStart', string> = say
/** The file with the recording of each text */
export const CLIPS: Record<string, string> = clips
