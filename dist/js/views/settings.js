// For grown-ups: turn off the automatic reading, delete the stars, and links to another guide and the source code.
// The mouse does not speak here.

import { SOLVED } from '../cube.js'
import { LESSONS } from '../lessons.js'
import { clearStars, readsAloud, setReadsAloud, starsWon } from '../store.js'
import { button, buttons, el, linkButton } from '../ui.js'

const GUIDE = 'https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner'
const REPOSITORY = 'https://github.com/luddwichr/rubics-trainer'
const STARS = LESSONS.length + 1 // the first meeting with the mouse wins one, too

const linkOut = (text, href) => linkButton(text, href, { target: '_blank', rel: 'noopener' })

export function showSettings({ cube, panel }) {
  cube.setState(SOLVED)
  cube.spinning = true

  const reading = el('input', {
    type: 'checkbox',
    checked: readsAloud(),
    onchange: () => setReadsAloud(reading.checked),
  })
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
    el('label', { class: 'option' }, reading, 'Pippa liest von allein vor'),
    status,
    actions,
    buttons(linkOut('Anleitung bei Wikibooks', GUIDE), linkOut('Quelltext auf GitHub', REPOSITORY)),
  )
}
