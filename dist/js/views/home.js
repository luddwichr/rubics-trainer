import { STORM } from '../lessons.js'
import { SAY } from '../texts.js'
import { buttons, el, icon, linkButton, speech } from '../ui.js'

const choice = (href, iconName, title, text) =>
  el('a', { href, class: 'choice' }, icon(iconName), el('span', {}, el('strong', {}, title), el('span', {}, text)))

export function showHome({ cube, panel }) {
  cube.setState(STORM)
  cube.spinning = true
  panel.append(
    el('h1', {}, 'Die Würfelmaus'),
    speech(SAY.hello),
    el(
      'nav',
      { class: 'choices' },
      choice('#/lernen', 'bulb', 'Lernen', 'Lern Schritt für Schritt, wie es geht.'),
      choice('#/spielen', 'mix', 'Spielen', 'Misch den Würfel und dreh los.'),
      choice('#/mein-wuerfel', 'camera', 'Mein Würfel', 'Lös deinen echten Würfel, Zug für Zug.'),
    ),
    buttons(linkButton('Einstellungen', '#/einstellungen', { kind: 'quiet', iconName: 'gear' })),
  )
}
