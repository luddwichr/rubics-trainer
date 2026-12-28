// The raven of the picnic in the background: tap it, and it says something cheeky.

import { pickOther } from './pick.ts'
import { hush, speak } from './speech.ts'
import { RAVEN_TEXTS } from './texts.ts'
import { el } from './ui.ts'

const SHOWN_MS = 6000 // long enough for the user to read it

/**
 * Puts the raven into the stage.
 * Returns how to make it quiet again.
 */
export function addRaven(stage: HTMLElement) {
  const bubble = el('div', { class: 'raven-says' })
  let last: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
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
