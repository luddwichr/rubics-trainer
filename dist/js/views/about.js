// For grown-ups: what the app does, how to install it, and how it was made.
// The mouse does not speak here.

import { SOLVED } from '../cube.js'
import { buttons, el, linkButton } from '../ui.js'

const GUIDE = 'https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner'
const REPOSITORY = 'https://github.com/luddwichr/rubics-trainer'
const INSTALL_ANDROID = 'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DAndroid'
const INSTALL_IPHONE = 'https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios'

const linkOut = (text, href) => linkButton(text, href, { target: '_blank', rel: 'noopener' })

export function showAbout({ cube, panel }) {
  cube.setState(SOLVED)
  cube.spinning = true
  panel.append(
    el(
      'section',
      { class: 'about' },
      el(
        'p',
        {},
        'Mit der Würfelmaus lernen Kinder Schritt für Schritt, den Zauberwürfel zu lösen. Kinder können üben, frei spielen oder den eigenen Würfel mit der Kamera einlesen.',
      ),
      buttons(linkOut('Anleitung bei Wikibooks', GUIDE)),
      el('h2', {}, 'Ohne Internet'),
      el(
        'p',
        {},
        'Nach dem ersten Besuch funktioniert die App auch ohne Internet. Die Bilder der Kamera bleiben auf dem Gerät.',
      ),
      el('h2', {}, 'Auf dem Startbildschirm'),
      el(
        'p',
        {},
        'Du kannst die Würfelmaus auf den Startbildschirm legen. Dann startet die Würfelmaus wie jede andere App. Die Anleitungen zeigen, wie das geht.',
      ),
      buttons(linkOut('Android mit Chrome', INSTALL_ANDROID), linkOut('iPhone mit Safari', INSTALL_IPHONE)),
      el('h2', {}, 'Mit KI gemacht'),
      el(
        'p',
        {},
        'Die Stimmen hat das Sprachmodell Qwen3-TTS (1.7B) auf einem eigenen Rechner erzeugt. Auch ein Großteil des Codes ist mit KI entstanden.',
      ),
      buttons(linkOut('Quelltext auf GitHub', REPOSITORY)),
    ),
  )
}
