import { STORM } from '../lessons.ts'
import { SAY } from '../texts.ts'
import { button, buttons, el, icon, keepFocus, linkButton, speech } from '../ui.ts'
import type { IconName } from '../ui.ts'
import { startUpdate, whenUpdateReady } from '../update.ts'
import type { App, Leave } from '../view.ts'

const choice = (href: string, iconName: IconName, title: string, text?: string) =>
  el(
    'a',
    { href, class: 'choice' },
    icon(iconName),
    el('span', {}, el('strong', {}, title), text && el('span', {}, text)),
  )

export function showHome({ cube, panel }: App): Leave {
  cube.setState(STORM)
  cube.canSway = true
  const greeting = speech(SAY.hello)
  panel.append(
    greeting,
    el(
      'nav',
      { class: 'choices' },
      choice('#/lernen', 'bulb', 'Lernen', 'Lerne Schritt für Schritt, wie es geht.'),
      choice('#/spielen', 'mix', 'Spielen', 'Mische den Würfel und drehe los.'),
      choice('#/mein-wuerfel', 'camera', 'Mein Würfel', 'Löse deinen echten Würfel, Zug für Zug.'),
      choice('#/merkzettel', 'list', 'Merkzettel'),
    ),
    buttons(
      linkButton('Einstellungen', '#/einstellungen', { kind: 'quiet', iconName: 'gear' }),
      linkButton('Über die App', '#/ueber', { kind: 'quiet', iconName: 'info' }),
    ),
  )
  return whenUpdateReady(() =>
    keepFocus(panel, () =>
      greeting.replaceWith(
        speech(SAY.updateReady),
        buttons(button('Aktualisieren', startUpdate, { kind: 'main', iconName: 'again' })),
      ),
    ),
  )
}
