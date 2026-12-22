// For grown-ups: delete the stars, and the way to the source code. The mouse does not speak here.

import { SOLVED } from '../cube.js'
import { LESSONS } from '../lessons.js'
import { clearStars, starsWon } from '../store.js'
import { button, buttons, el, linkButton } from '../ui.js'

const REPOSITORY = 'https://github.com/luddwichr/rubics-trainer'
const STARS = LESSONS.length + 1 // the first meeting with the mouse wins one, too

export function showSettings({ cube, panel }) {
  cube.setState(SOLVED)
  cube.spinning = true

  const status = el('p', { 'aria-live': 'polite', tabindex: '-1' })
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
    status,
    actions,
    buttons(linkButton('Quelltext auf GitHub', REPOSITORY, { target: '_blank', rel: 'noopener' })),
  )
}
