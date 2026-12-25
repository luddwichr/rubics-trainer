// Everything the mouse and the raven can say, and the name of the recording for it.
// generate.py reads this as JSON.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error The app is plain JavaScript without types.
import { COLORS } from '../../dist/js/cube.js'
// @ts-expect-error
import { FIRST_MEETING, LESSONS, SHORTCUT } from '../../dist/js/lessons.js'
// @ts-expect-error
import { RAVEN_TEXTS, SAY, SHOT_TEXTS, STEP_TEXTS, nextText, praiseText, problemText } from '../../dist/js/texts.js'

type Lesson = { title: string; goal: string; pages: { text: string }[] }
const lessons: Lesson[] = LESSONS
const problems = [
  { kind: 'empty' },
  { kind: 'piece' },
  { kind: 'twist' },
  ...COLORS.flatMap((color: string) => [8, 10].map((count) => ({ kind: 'count', color, count }))),
]

const MOUSE_TEXTS = new Set<string>([
  ...Object.values<string>(SAY),
  ...[FIRST_MEETING, ...lessons, SHORTCUT].flatMap(({ pages }: Pick<Lesson, 'pages'>) => pages.map(({ text }) => text)),
  ...lessons.map(({ goal }) => goal),
  ...lessons.map(({ title }) => nextText(title)),
  // After the last stage the cube is finished, and the mouse says something else.
  ...lessons.slice(0, -1).map(({ title }) => praiseText(title)),
  ...Object.values<string>(STEP_TEXTS),
  ...Object.values<string>(SHOT_TEXTS),
  ...problems.map(problemText),
])

export const ravenTexts: string[] = RAVEN_TEXTS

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
  ...clipsOf(ravenTexts, { ...voice, sampleText: ravenSampleText }, hashOf('raven.wav')),
])
export const unknownRetakes = Object.keys(retakes).filter((text) => !(text in CLIPS))

if (import.meta.main) {
  const pronouncedTexts = Object.fromEntries(Object.keys(CLIPS).map((text) => [text, pronounced(text)]))
  console.log(JSON.stringify({ clips: CLIPS, ravenTexts, pronouncedTexts }))
}
