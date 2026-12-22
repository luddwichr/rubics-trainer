// The raven of the picnic in the background: tap it, and it says something cheeky.

import { pickOther } from './pick.js'
import { hush, speak } from './speech.js'
import { RAVEN_TEXTS } from './texts.js'
import { el } from './ui.js'

const SHOWN_MS = 6000 // long enough for the user to read it

/**
 * Puts the raven into the stage.
 * Returns how to make it quiet again.
 */
export function addRaven(stage) {
  // Already there before the first words, so that screen readers announce them
  const bubble = el('div', { class: 'raven-says', 'aria-live': 'polite' })
  let last = null
  let timer
  const clear = () => {
    clearTimeout(timer)
    bubble.replaceChildren()
  }
  const talk = () => {
    last = pickOther(RAVEN_TEXTS, last)
    clear()
    bubble.append(el('p', {}, last))
    timer = setTimeout(clear, SHOWN_MS)
    speak([last])
  }
  stage.append(el('button', { type: 'button', class: 'raven', 'aria-label': 'Rabe', onclick: talk }), bubble)
  return () => {
    clear()
    hush()
  }
}
