// The tricks as pictures with words, for the sheet and for playing.

import { LESSONS, trickPages } from './lessons.ts'
import { movePicture, partClassesOf } from './pictures.ts'
import { TRICK_PARTS, TRICKS } from './solver.ts'
import { MOVE_TEXTS, TRICK_NAMES } from './texts.ts'
import type { TrickName } from './texts.ts'
import { el } from './ui.ts'

export function trickStrip(trick: TrickName) {
  const partClasses = partClassesOf(TRICK_PARTS[trick])
  return el(
    'ol',
    { class: 'strip labelled' },
    TRICKS[trick].map((move, i) =>
      el('li', { class: partClasses[i] }, movePicture(move), el('span', {}, MOVE_TEXTS[move])),
    ),
  )
}

/** What the sheet says about one station, short enough to read while solving */
export function trickCard(stage: number) {
  const lesson = LESSONS[stage]!
  return el(
    'section',
    { class: 'trick-card' },
    el('h2', {}, `${stage + 1}. ${lesson.title}`),
    lesson.summary.map((text) => el('p', {}, text)),
    trickPages(lesson).map(({ trick }) => [el('h3', {}, TRICK_NAMES[trick]), trickStrip(trick)]),
  )
}
