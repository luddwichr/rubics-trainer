// All tricks on one page, to look at next to a real cube, to try on the cube of the app, or to print.

import type { CubeView } from '../cube-view.ts'
import { LESSONS, helpPage, trickPages } from '../lessons.ts'
import type { Example, Lesson } from '../lessons.ts'
import { TRICK_PARTS } from '../solver.ts'
import { TRICK_NAMES } from '../texts.ts'
import { trickStrip } from '../trick-card.ts'
import { button, buttons, cubePicture, el, keepFocus, moveStrip, roofPictures } from '../ui.ts'
import type { Child } from '../ui.ts'
import type { App } from '../view.ts'

/** How long after the last turn a tap still belongs to the button "Dreh!", in milliseconds */
const LATE_TAP = 700

/**
 * Lets the user try one example at a time on the cube.
 * Returns a function that builds the part of the sheet for an example, with the content that is always there.
 */
function trials(cube: CubeView) {
  let closeOpenOne: (() => void) | null = null

  function rest() {
    cube.reset()
    cube.spinning = true
  }

  return (
    name: string,
    { cube: start, piece, moves = [], trick }: Partial<Example> & Pick<Example, 'cube'>,
    ...content: Child[]
  ) => {
    const trial = el('div', { class: 'trial no-print' })
    const example = el('div', { class: 'example' }, content, trial)
    let done = 0
    let lastTurn = 0

    const show = (...children: Node[]) => keepFocus(trial, () => trial.replaceChildren(...children))

    function showClosed() {
      const open = button('Ausprobieren', () => begin(), { iconName: 'turn' })
      open.setAttribute('aria-label', `Ausprobieren: ${name}`)
      show(buttons(open))
    }
    function showOpen() {
      const isTurning = done < moves.length
      cube.canTurn = isTurning
      cube.point({ piece, arrow: moves[done] })
      show(
        moveStrip(moves, done, trick && TRICK_PARTS[trick]),
        buttons(
          isTurning
            ? button('Dreh!', turn, { kind: 'main', iconName: 'turn' })
            : button('Noch einmal', again, { kind: 'main', iconName: 'again' }),
          button('Schließen', close),
        ),
      )
    }

    function begin() {
      closeOpenOne?.()
      closeOpenOne = close
      done = 0
      cube.halt()
      cube.spinning = false
      cube.setState(start)
      cube.look()
      cube.accepts = (move) => moves[done] === move
      cube.onMove = goOn
      example.classList.add('trying')
      showOpen()
      trial.scrollIntoView({ block: 'nearest' })
    }
    function goOn() {
      done++
      lastTurn = performance.now()
      showOpen()
    }
    /** The button is where "Dreh!" was, so one quick tap too many must not start over. */
    function again() {
      if (performance.now() - lastTurn > LATE_TAP) {
        begin()
      }
    }
    async function turn() {
      const move = moves[done]
      if (move && !cube.isBusy && (await cube.play([move]))) {
        goOn()
      }
    }
    function close() {
      closeOpenOne = null
      rest()
      example.classList.remove('trying')
      showClosed()
      trial.scrollIntoView({ block: 'nearest' })
    }

    showClosed()
    return example
  }
}

function shortcutPart(
  { title, summary, pages, sheetPage }: NonNullable<Lesson['shortcut']>,
  example: ReturnType<typeof trials>,
) {
  const page = pages[sheetPage]!
  const trick = page.trick!
  return el(
    'div',
    { class: 'shortcut' },
    el('h3', {}, TRICK_NAMES[trick]),
    el('p', {}, summary),
    example(`${title}, ${TRICK_NAMES[trick]}`, page, trickStrip(trick)),
  )
}

export function showCheatsheet({ cube, panel }: App) {
  cube.spinning = true
  const example = trials(cube)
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
      LESSONS.map((lesson, i) => {
        const { title, summary, help, shortcut, pages, sheetPage } = lesson
        const { cube: state, piece, pictures } = pages[sheetPage]!
        return el(
          'li',
          {},
          el(
            'div',
            { class: 'hold' },
            cubePicture(state, piece),
            el(
              'div',
              { class: 'hold-text' },
              el('h2', {}, `${i + 1}. ${title}`),
              summary.map((text) => el('p', {}, text)),
            ),
            pictures && roofPictures(pictures),
          ),
          lesson.example && example(title, lesson.example),
          trickPages(lesson).map((page) => [
            el('h3', {}, TRICK_NAMES[page.trick]),
            example([...new Set([title, TRICK_NAMES[page.trick]])].join(', '), page, trickStrip(page.trick)),
          ]),
          shortcut && shortcutPart(shortcut, example),
          help &&
            el(
              'div',
              { class: 'help' },
              example(
                `${title}, Klappt es nicht?`,
                helpPage(lesson),
                el('h3', {}, 'Klappt es nicht?'),
                el('p', {}, help),
              ),
            ),
        )
      }),
    ),
  )
}
