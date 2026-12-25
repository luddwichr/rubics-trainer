// All tricks on one page, to look at next to a real cube, to try on the cube of the app, or to print.

import { LESSONS, helpPage, trickPages } from '../lessons.js'
import { TRICK_PARTS, TRICKS } from '../solver.js'
import { MOVE_TEXTS, TRICK_NAMES } from '../texts.js'
import { button, buttons, cubePicture, el, movePicture, moveStrip, partClassesOf, roofPictures } from '../ui.js'

function trickStrip(trick) {
  const partClasses = partClassesOf(TRICK_PARTS[trick])
  return el(
    'ol',
    { class: 'strip labelled' },
    TRICKS[trick].map((move, i) =>
      el('li', { class: partClasses[i] }, movePicture(move), el('span', {}, MOVE_TEXTS[move])),
    ),
  )
}

/** How long after the last turn a tap still belongs to the button "Dreh!", in milliseconds */
const LATE_TAP = 700

/**
 * Lets the user try one example at a time on the cube.
 * Returns a function that builds the part of the sheet for an example, with the content that is always there.
 */
function trials(cube) {
  let closeOpenOne = null

  function rest() {
    cube.reset()
    cube.spinning = true
  }

  return (name, { cube: start, piece, moves, trick }, ...content) => {
    const trial = el('div', { class: 'trial no-print' })
    const example = el('div', { class: 'example' }, content, trial)
    let done = 0
    let lastTurn = 0

    /** Keeps the focus here, because the button that had it is gone. */
    function show(...children) {
      const hadFocus = trial.contains(document.activeElement)
      trial.replaceChildren(...children)
      if (hadFocus) {
        trial.querySelector('button').focus({ preventScroll: true })
      }
    }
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
        moveStrip(moves, done, TRICK_PARTS[trick]),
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
      cube.onMove = () => {
        done++
        lastTurn = performance.now()
        showOpen()
      }
      example.classList.add('trying')
      showOpen()
      trial.scrollIntoView({ block: 'nearest' })
    }
    /** The button is where "Dreh!" was, so one quick tap too many must not start over. */
    function again() {
      if (performance.now() - lastTurn > LATE_TAP) {
        begin()
      }
    }
    async function turn() {
      if (!cube.isBusy && (await cube.play([moves[done]]))) {
        cube.onMove()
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

function shortcutPart({ title, summary, pages, sheetPage }, example) {
  const page = pages[sheetPage]
  return el(
    'div',
    { class: 'shortcut' },
    el('h3', {}, TRICK_NAMES[page.trick]),
    el('p', {}, summary),
    example(`${title}, ${TRICK_NAMES[page.trick]}`, page, trickStrip(page.trick)),
  )
}

export function showCheatsheet({ cube, panel }) {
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
        const { cube: state, piece, pictures } = pages[sheetPage]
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
