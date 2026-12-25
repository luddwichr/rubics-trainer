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
      choice('#/lernen', 'bulb', 'Lernen', 'Lerne Schritt für Schritt, wie es geht.'),
      choice('#/spielen', 'mix', 'Spielen', 'Mische den Würfel und drehe los.'),
      choice('#/mein-wuerfel', 'camera', 'Mein Würfel', 'Löse deinen echten Würfel, Zug für Zug.'),
    ),
    buttons(linkButton('Merkzettel', '#/merkzettel', { iconName: 'list' })),
    buttons(
      linkButton('Einstellungen', '#/einstellungen', { kind: 'quiet', iconName: 'gear' }),
      linkButton('Über die App', '#/ueber', { kind: 'quiet', iconName: 'info' }),
    ),
  )
}
