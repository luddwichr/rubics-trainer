// All tricks on one page, to look at next to a real cube, to try on the cube of the app, or to print.

import type { CubeView } from '../cube-view.ts'
import { LESSONS, helpPage, trickPages } from '../lessons.ts'
import type { Example, Lesson } from '../lessons.ts'
import { cubePicture, moveStrip, roofPictures } from '../pictures.ts'
import { Practice } from '../practice.ts'
import { TRICK_PARTS } from '../solver.ts'
import { myCenters } from '../store.ts'
import { TRICK_NAMES } from '../texts.ts'
import { trickStrip } from '../trick-card.ts'
import { button, buttons, el, keepFocus } from '../ui.ts'
import type { Child } from '../ui.ts'
import type { App } from '../view.ts'

/** How long after the last turn a tap still belongs to the button "Dreh!", in milliseconds */
const LATE_TAP = 700

/**
 * Lets the user try the examples of the sheet on the cube, one at a time.
 * Returns a function that builds the part of the sheet for an example, with the content that is always there.
 */
function makeTrials(cube: CubeView) {
  let closeOpenOne: (() => void) | null = null

  return (
    name: string,
    { cube: start, piece, moves = [], trick }: Partial<Example> & Pick<Example, 'cube'>,
    ...content: Child[]
  ) => {
    const trial = el('div', { class: 'trial no-print' })
    const example = el('div', { class: 'example' }, content, trial)
    let practice: Practice
    let lastTurn = 0

    const show = (...children: Node[]) => keepFocus(trial, () => trial.replaceChildren(...children))

    function showClosed() {
      const open = button('Ausprobieren', begin, { iconName: 'turn' })
      open.setAttribute('aria-label', `Ausprobieren: ${name}`)
      show(buttons(open))
    }
    function showOpen() {
      cube.point({ piece, arrow: practice.next })
      show(
        moveStrip(moves, practice.done, trick && TRICK_PARTS[trick]),
        buttons(
          practice.isFinished
            ? button('Noch einmal', again, { kind: 'main', iconName: 'again' })
            : button('Dreh!', () => practice.turn(), { kind: 'main', iconName: 'turn' }),
          button('Schließen', close),
        ),
      )
    }

    function begin() {
      closeOpenOne?.()
      closeOpenOne = close
      cube.halt()
      cube.canSway = false
      cube.setState(start)
      cube.look()
      practice = new Practice(cube, moves, () => {
        lastTurn = performance.now()
        showOpen()
      })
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
    function close() {
      closeOpenOne = null
      cube.reset()
      cube.canSway = true
      example.classList.remove('trying')
      showClosed()
      trial.scrollIntoView({ block: 'nearest' })
    }

    showClosed()
    return example
  }
}
type MakeTrial = ReturnType<typeof makeTrials>

function shortcutPart({ title, summary, pages, sheetPage }: NonNullable<Lesson['shortcut']>, makeTrial: MakeTrial) {
  const page = pages[sheetPage]!
  const trick = page.trick!
  return el(
    'div',
    { class: 'shortcut' },
    el('h3', {}, TRICK_NAMES[trick]),
    el('p', {}, summary),
    makeTrial(`${title}, ${TRICK_NAMES[trick]}`, page, trickStrip(trick)),
  )
}

const helpPart = (lesson: Lesson, help: string, makeTrial: MakeTrial) =>
  el(
    'div',
    { class: 'help' },
    makeTrial(
      `${lesson.title}, Klappt es nicht?`,
      helpPage(lesson),
      el('h3', {}, 'Klappt es nicht?'),
      el('p', {}, help),
    ),
  )

function lessonPart(lesson: Lesson, number: number, makeTrial: MakeTrial) {
  const { title, summary, example, help, shortcut, pages, sheetPage } = lesson
  const { cube, piece, pictures } = pages[sheetPage]!
  return el(
    'li',
    {},
    el(
      'div',
      { class: 'hold' },
      cubePicture(cube, myCenters(), piece),
      el(
        'div',
        { class: 'hold-text' },
        el('h2', {}, `${number}. ${title}`),
        summary.map((text) => el('p', {}, text)),
      ),
      pictures && roofPictures(pictures),
    ),
    example && makeTrial(title, example),
    trickPages(lesson).map((page) => {
      const trickName = TRICK_NAMES[page.trick]
      const name = trickName === title ? title : `${title}, ${trickName}`
      return [el('h3', {}, trickName), makeTrial(name, page, trickStrip(page.trick))]
    }),
    shortcut && shortcutPart(shortcut, makeTrial),
    help && helpPart(lesson, help, makeTrial),
  )
}

export function showCheatsheet({ cube, panel }: App) {
  cube.canSway = true
  const makeTrial = makeTrials(cube)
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
      LESSONS.map((lesson, i) => lessonPart(lesson, i + 1, makeTrial)),
    ),
  )
}
