// For grown-ups: turn off the automatic reading, choose the colors of the real cube and delete the stars.
// The mouse does not speak here.

import { ALL_CENTERS, B, L, R, SOLVED } from '../cube.ts'
import type { Color } from '../cube.ts'
import { LESSONS } from '../lessons.ts'
import { chooseCenters, clearStars, myCenters, readsAloud, setReadsAloud, starsWon } from '../store.ts'
import { COLOR_NAMES } from '../texts.ts'
import { button, buttons, el } from '../ui.ts'
import type { App } from '../view.ts'

const STARS = LESSONS.length + 1 // the first meeting with the mouse wins one, too

function readingToggle() {
  const choice = (text: string, on: boolean) =>
    el(
      'label',
      {},
      el('input', { type: 'radio', name: 'reading', checked: readsAloud() === on, onchange: () => setReadsAloud(on) }),
      text,
    )
  return el(
    'fieldset',
    { class: 'toggle' },
    el('legend', {}, 'Soll Pippa automatisch vorlesen?'),
    choice('Ja', true),
    choice('Nein', false),
  )
}

function centersChoice(onChoice: (centers: readonly Color[]) => void) {
  const chosen = myCenters().join()
  const select = el(
    'select',
    { onchange: () => onChoice(ALL_CENTERS[select.selectedIndex]!) },
    ALL_CENTERS.map((centers) =>
      el(
        'option',
        { selected: centers.join() === chosen },
        [R, B, L].map((face) => COLOR_NAMES[centers[face]!]).join(', '),
      ),
    ),
  )
  return el(
    'label',
    { class: 'choose' },
    el(
      'span',
      {},
      'Die App verwendet überall die Farben von deinem Würfel. Halte deinen Würfel so: Gelb ist oben, Grün ist vorne. Welche Farben sind rechts, hinten und links?',
    ),
    select,
  )
}

export function showSettings({ cube, panel }: App) {
  cube.setState(SOLVED)
  cube.canSway = true

  const status = el('p', { tabindex: '-1' })
  const actions = buttons()
  const remove = button('Sterne löschen', ask)
  const letKeep = () => {
    showStars()
    remove.focus()
  }
  // As wide as the button to delete and in its place, so that a double tap there cannot delete anything
  const keep = button('Nein, behalten', letKeep, { kind: 'main' })

  function showStars() {
    const won = starsWon().length
    status.textContent = `Du hast ${won} von ${STARS} Sternen.`
    remove.disabled = won === 0
    actions.replaceChildren(remove)
  }
  function ask() {
    status.textContent = 'Willst du wirklich alle Sterne löschen?'
    const confirm = button('Ja, löschen', () => {
      clearStars()
      showStars()
      // The button to delete is disabled now, so the focus goes to what is left to read
      status.focus()
    })
    actions.replaceChildren(keep, confirm)
    keep.focus()
  }

  showStars()
  panel.append(
    readingToggle(),
    centersChoice((centers) => {
      chooseCenters(centers)
      cube.setCenters(centers)
    }),
    status,
    actions,
  )
}
