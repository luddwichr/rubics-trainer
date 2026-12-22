// All tricks on one page, to look at next to a real cube or to print.

import { LESSONS } from '../lessons.js'
import { TRICKS } from '../solver.js'
import { MOVE_TEXTS, TRICK_NAMES } from '../texts.js'
import { button, el, movePicture } from '../ui.js'

export function showCheatsheet({ panel }) {
  panel.append(
    el(
      'p',
      { class: 'lead' },
      'Leg den Merkzettel neben deinen Würfel. Die gelbe Mitte ist oben. Erst beim Kopfstand kommt sie nach unten.',
    ),
    el(
      'div',
      { class: 'buttons no-print' },
      button('Drucken', () => window.print(), { iconName: 'print' }),
    ),
    el(
      'ol',
      { class: 'sheet' },
      LESSONS.map(({ title, summary, pages }, i) =>
        el(
          'li',
          {},
          el('h2', {}, `${i + 1}. ${title}`),
          summary.map((text) => el('p', {}, text)),
          [...new Set(pages.flatMap(({ trick }) => trick ?? []))].map((trick) => [
            el('h3', {}, TRICK_NAMES[trick]),
            el(
              'ol',
              { class: 'strip labelled' },
              TRICKS[trick].map((move) => el('li', {}, movePicture(move), el('span', {}, MOVE_TEXTS[move]))),
            ),
          ]),
        ),
      ),
    ),
  )
}
