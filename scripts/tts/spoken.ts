// Everything the mouse and the raven can say, and the name of the recording for it.
// generate.py reads this as JSON.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ALL_CENTERS, COLORS, EDGES, FACES } from '../../src/app/cube.ts'
import { FIRST_MEETING, LESSONS, SHORTCUT, textFor } from '../../src/app/lessons.ts'
import type { Problem } from '../../src/app/problem.ts'
import { RAVEN_TEXTS, SAY, STEP_TEXTS, nextText, praiseText, problemText, shotText } from '../../src/app/texts.ts'

const problems: Problem[] = [
  { kind: 'empty' },
  { kind: 'piece', stickers: EDGES[0]! },
  { kind: 'twist', stickers: EDGES[0]! },
  { kind: 'twist', stickers: [] },
  ...COLORS.flatMap((color) => [8, 10].map((count) => ({ kind: 'count' as const, color, count }))),
]

const MOUSE_TEXTS = new Set([
  ...Object.values(SAY),
  ...[FIRST_MEETING, ...LESSONS, SHORTCUT].flatMap(({ pages }) =>
    pages.flatMap((page) => ALL_CENTERS.map((centers) => textFor(page, centers))),
  ),
  ...LESSONS.map(({ goal }) => goal),
  ...LESSONS.map(({ title }) => nextText(title)),
  // After the last stage the cube is finished, and the mouse says something else.
  ...LESSONS.slice(0, -1).map(({ title }) => praiseText(title)),
  ...Object.values(STEP_TEXTS),
  ...ALL_CENTERS.flatMap((centers) => FACES.map((face) => shotText(face, centers[face]!))),
  ...problems.map(problemText),
])

const read = (file: string) => readFileSync(join(import.meta.dirname, file))
const {
  retakes,
  pronunciations,
  ravenSampleText,
  ...voice
}: {
  retakes: Record<string, number>
  pronunciations: Record<string, string>
  ravenSampleText: string
  sampleText: string
} = JSON.parse(read('voice.json').toString())
const hashOf = (file: string) => createHash('sha256').update(read(file)).digest('hex')

/** The text as the speech model gets it, with the words respelled that it would pronounce wrongly */
const pronounced = (text: string) => text.replace(/\p{L}+/gu, (word) => pronunciations[word] ?? word)

/**
 * The name changes with the text, its pronunciation, the voice and the retake, so a changed recording is never mixed up
 * with an old one.
 */
function clipsOf(texts: Iterable<string>, speaker: typeof voice, sample: string): [string, string][] {
  return [...texts].map((text) => {
    const hash = createHash('sha256').update(JSON.stringify([pronounced(text), speaker, sample, retakes[text] ?? 0]))
    return [text, `${hash.digest('hex').slice(0, 16)}.mp3`]
  })
}

export const CLIPS: Record<string, string> = Object.fromEntries([
  ...clipsOf(MOUSE_TEXTS, voice, hashOf('voice.wav')),
  ...clipsOf(RAVEN_TEXTS, { ...voice, sampleText: ravenSampleText }, hashOf('raven.wav')),
])
export const unknownRetakes = Object.keys(retakes).filter((text) => !(text in CLIPS))

if (import.meta.main) {
  const pronouncedTexts = Object.fromEntries(Object.keys(CLIPS).map((text) => [text, pronounced(text)]))
  console.log(JSON.stringify({ clips: CLIPS, ravenTexts: RAVEN_TEXTS, pronouncedTexts }))
}
