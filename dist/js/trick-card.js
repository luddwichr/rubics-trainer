// The tricks as pictures with words, for the sheet and for playing.

import { LESSONS, trickPages } from './lessons.js'
import { TRICK_PARTS, TRICKS } from './solver.js'
import { MOVE_TEXTS, TRICK_NAMES } from './texts.js'
import { el, movePicture, partClassesOf } from './ui.js'

export function trickStrip(trick) {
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
export function trickCard(stage) {
  const lesson = LESSONS[stage]
  return el(
    'section',
    { class: 'trick-card' },
    el('h2', {}, `${stage + 1}. ${lesson.title}`),
    lesson.summary.map((text) => el('p', {}, text)),
    trickPages(lesson).map(({ trick }) => [el('h3', {}, TRICK_NAMES[trick]), trickStrip(trick)]),
  )
}
