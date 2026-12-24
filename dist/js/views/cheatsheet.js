// All tricks on one page, to look at next to a real cube or to print.

import { LESSONS } from '../lessons.js'
import { TRICKS } from '../solver.js'
import { MOVE_TEXTS, TRICK_NAMES } from '../texts.js'
import { button, cubePicture, el, movePicture, roofPictures } from '../ui.js'

export function showCheatsheet({ panel }) {
  panel.append(
    el(
      'p',
      { class: 'lead' },
      'Lege den Merkzettel neben deinen Würfel. Die gelbe Mitte ist oben. Erst beim Kopfstand kommt die gelbe Mitte nach unten.',
    ),
    el(
      'div',
      { class: 'buttons no-print' },
      button('Drucken', () => window.print(), { iconName: 'print' }),
    ),
    el(
      'ol',
      { class: 'sheet' },
      LESSONS.map(({ title, summary, help, pages, sheetPage }, i) => {
        const { cube, piece, pictures } = pages[sheetPage]
        return el(
          'li',
          {},
          el(
            'div',
            { class: 'hold' },
            cubePicture(cube, piece),
            el(
              'div',
              { class: 'hold-text' },
              el('h2', {}, `${i + 1}. ${title}`),
              summary.map((text) => el('p', {}, text)),
            ),
            pictures && roofPictures(pictures),
          ),
          [...new Set(pages.flatMap(({ trick }) => trick ?? []))].map((trick) => [
            el('h3', {}, TRICK_NAMES[trick]),
            el(
              'ol',
              { class: 'strip labelled' },
              TRICKS[trick].map((move) => el('li', {}, movePicture(move), el('span', {}, MOVE_TEXTS[move]))),
            ),
          ]),
          help && el('div', { class: 'help' }, el('h3', {}, 'Klappt es nicht?'), el('p', {}, help)),
        )
      }),
    ),
  )
}
