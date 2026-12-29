// For grown-ups: what the app does, how to install it, and how it was made.
// The mouse does not speak here.

import { SOLVED } from '../cube.ts'
import { KEY_MOVES, keyOf } from '../game.ts'
import { describeAll } from '../store.ts'
import { MOVE_TEXTS } from '../texts.ts'
import { button, buttons, el, icon, keepFocus, linkButton } from '../ui.ts'
import type { Child } from '../ui.ts'
import { findUpdate, startUpdate } from '../update.ts'
import type { App } from '../view.ts'

const GUIDE_WIKIBOOKS = 'https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner'
const GUIDE_CUBESOLVE = 'https://cubesolve.com/wie-man-einen-zauberwurfel-rubiks-cube-lost-de/'
const GUIDE_RUWIX = 'https://ruwix.com/the-rubiks-cube/how-to-solve-the-rubiks-cube-beginners-method/'
const REPOSITORY = 'https://github.com/luddwichr/rubics-trainer'
const NEW_ISSUE = `${REPOSITORY}/issues/new`
const INSTALL_CHROME = 'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DAndroid'
const INSTALL_FIREFOX = 'https://support.mozilla.org/de/kb/verwendung-von%20web-apps-in-firefox-fur-android'
const INSTALL_IPHONE = 'https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios'

const linkOut = (text: string, href: string) => linkButton(text, href, { target: '_blank', rel: 'noopener' })

/** A part that only shows its title until the user opens it */
const entry = (title: string, ...content: Child[]) =>
  el(
    'details',
    {},
    el('summary', {}, icon('next'), el('h2', {}, title)),
    el('div', { class: 'about-content' }, content),
  )

/** Copies what the app remembers, or shows it to copy by hand, because browsers only allow copying over HTTPS. */
function copyData() {
  const status = el('p', { role: 'status' })
  const byHand = el('div', {})

  async function copy() {
    const data = describeAll(`${import.meta.env.COMMIT}, ${import.meta.env.BUILD_TIME}`)
    try {
      await navigator.clipboard.writeText(data)
      status.textContent = 'Die Daten sind in der Zwischenablage. Füge die Daten in deine Meldung ein.'
      byHand.replaceChildren()
    } catch {
      status.textContent = 'Der Browser erlaubt das Kopieren nicht.'
      showData(data)
    }
  }
  function showData(data: string) {
    const field = el('textarea', { readonly: true, rows: 5 }, data)
    byHand.replaceChildren(el('label', { class: 'data' }, 'Kopiere die Daten von Hand:', field))
    field.focus()
    field.select()
  }
  return [buttons(button('Daten kopieren', copy)), status, byHand]
}

const SEARCH_RESULTS = {
  ready: 'Eine neue Version ist da.',
  current: 'Du hast die neueste Version.',
  failed: 'Die Suche hat nicht geklappt. Prüfe die Verbindung zum Internet.',
  impossible: 'Dieser Browser speichert die App nicht. Lade die Seite neu, dann ist die App aktuell.',
}

/** Looks for a new version, and offers to start it. */
function updateSearch() {
  const status = el('p', { role: 'status' })
  const start = button('Nach Updates suchen', search)
  const action = buttons(start)
  let isSearching = false

  async function search() {
    if (isSearching) {
      return
    }
    showSearching(true)
    status.textContent = ''
    const result = await findUpdate()
    showSearching(false)
    status.textContent = SEARCH_RESULTS[result]
    // This is the last entry, so the status is often below the edge of the screen.
    status.scrollIntoView({ block: 'nearest' })
    if (result === 'ready') {
      keepFocus(action, () => action.replaceChildren(button('Aktualisieren', startUpdate, { kind: 'main' })))
    }
  }
  function showSearching(on: boolean) {
    isSearching = on
    // Not "disabled", because that would take the keyboard focus away.
    start.ariaDisabled = on ? 'true' : null
    start.replaceChildren(
      ...(on ? [el('i', { class: 'ring' }), el('span', {}, 'Suche läuft')] : [el('span', {}, 'Nach Updates suchen')]),
    )
  }
  return [action, status]
}

export function showAbout({ cube, panel }: App) {
  cube.setState(SOLVED)
  cube.canSway = true
  const buildTime = new Date(import.meta.env.BUILD_TIME).toLocaleString('de-DE', {
    dateStyle: 'long',
    timeStyle: 'short',
  })
  panel.append(
    el(
      'section',
      { class: 'about' },
      el(
        'p',
        {},
        'Mit der Würfelmaus lernen Kinder Schritt für Schritt, den Zauberwürfel zu lösen. Kinder können üben, frei spielen oder den eigenen Würfel mit der Kamera einlesen. Die Bilder der Kamera bleiben auf dem Gerät.',
      ),
      entry(
        'Andere Anleitungen',
        el('p', {}, 'Auch diese Seiten erklären, wie du den Zauberwürfel löst:'),
        buttons(
          linkOut('Wikibooks', GUIDE_WIKIBOOKS),
          linkOut('CubeSolve', GUIDE_CUBESOLVE),
          linkOut('Ruwix (Englisch)', GUIDE_RUWIX),
        ),
      ),
      entry('Offline nutzen', el('p', {}, 'Nach dem ersten Besuch funktioniert die App auch ohne Internet.')),
      entry(
        'Als App installieren',
        el(
          'p',
          {},
          'Du kannst die Würfelmaus auf den Startbildschirm legen. Dann startet die Würfelmaus wie jede andere App. Die Anleitungen zeigen, wie das geht.',
        ),
        buttons(
          linkOut('Android mit Chrome', INSTALL_CHROME),
          linkOut('Android mit Firefox', INSTALL_FIREFOX),
          linkOut('iPhone mit Safari', INSTALL_IPHONE),
        ),
      ),
      entry(
        'Steuerung mit der Tastatur',
        el('p', {}, 'Beim Spielen und Üben drehen diese Tasten den Würfel:'),
        el(
          'ul',
          { class: 'keys' },
          KEY_MOVES.map((move) => el('li', {}, el('kbd', {}, keyOf(move)), ` ${MOVE_TEXTS[move]}`)),
        ),
        el('p', {}, 'Mit der Umschalttaste geht es andersherum.'),
      ),
      entry(
        'Wie die App entstanden ist',
        el('p', {}, 'Den Quelltext hat ein KI-Coding-Agent erzeugt.'),
        el('p', {}, 'Die Stimmen hat das Sprachmodell Qwen3-TTS (1.7B) erzeugt.'),
        buttons(linkOut('Quelltext auf GitHub', REPOSITORY)),
      ),
      entry(
        'Fehler melden',
        el(
          'p',
          {},
          'Hast du einen Fehler bemerkt? Dann schicke diese Daten mit deiner Meldung. Die Daten helfen, die Ursache zu finden. Die App kopiert die Daten nur in die Zwischenablage und verschickt nichts.',
        ),
        copyData(),
        el('p', {}, 'Für eine Meldung auf GitHub brauchst du dort ein Konto.'),
        buttons(linkOut('Fehler auf GitHub melden', NEW_ISSUE)),
      ),
      entry(
        'Version',
        el('p', {}, `Erstellt am ${buildTime} Uhr`),
        el('p', {}, `Commit: ${import.meta.env.COMMIT}`),
        updateSearch(),
      ),
    ),
  )
}
