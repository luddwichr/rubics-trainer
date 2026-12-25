import { addButterfly } from './butterfly.js'
import { CubeView } from './cube-view.js'
import { addRaven } from './raven.js'
import { readOutAfterTaps, storeClips } from './speech.js'
import { SAY } from './texts.js'
import { speech } from './ui.js'
import { showAbout } from './views/about.js'
import { showCheatsheet } from './views/cheatsheet.js'
import { showHome } from './views/home.js'
import { hasExercise, isStation, showExercise, showJourney, showStation, stationTitle } from './views/journey.js'
import { showMyCube } from './views/my-cube.js'
import { showPlay } from './views/play.js'
import { showSettings } from './views/settings.js'

const $ = (selector) => document.querySelector(selector)
const panel = $('.panel')
const stage = $('.stage')
const quiet = addRaven(stage)
addButterfly($('.butterfly-path'))
readOutAfterTaps()
const go = (path) => {
  location.hash = `#${path}`
}

/** Which view belongs to the address, its title, and where the back button leads. */
function route(path) {
  const [part, number, exercise] = path.split('/').filter(Boolean)
  const station = Number(number)
  if (part === 'lernen' && number !== undefined && isStation(station)) {
    return exercise && hasExercise(station)
      ? {
          name: 'game',
          show: (app) => showExercise(app, station),
          title: stationTitle(station),
          back: `/lernen/${station}`,
        }
      : {
          name: 'lesson',
          show: (app) => showStation(app, station),
          title: stationTitle(station),
          back: '/lernen',
        }
  }
  const views = {
    lernen: { name: 'journey', show: showJourney, title: 'Lernen', back: '/' },
    merkzettel: { name: 'sheet', show: showCheatsheet, title: 'Merkzettel', back: '/' },
    spielen: { name: 'game', show: showPlay, title: 'Spielen', back: '/' },
    'mein-wuerfel': { name: 'game', show: showMyCube, title: 'Mein Würfel', back: '/' },
    einstellungen: { name: 'settings', show: showSettings, title: 'Einstellungen', back: '/' },
    ueber: { name: 'about', show: showAbout, title: 'Über die App', back: '/' },
  }
  return views[part] ?? { name: 'home', show: showHome, title: 'Die Würfelmaus' }
}

let cube
try {
  cube = new CubeView($('#cube'))
} catch {
  panel.append(speech(SAY.cannotDraw))
}

/** Where the user most likely goes on: the main button, the next station, or the first entry of the start page */
const WAY_ON = '.main, .next a, .choice'

let leave = null
function open() {
  const focused = document.activeElement
  leave?.()
  quiet()
  const { name, show, title, back } = route(location.hash.slice(1))
  document.body.dataset.view = name
  document.title = name === 'home' ? title : `${title} – Die Würfelmaus`
  $('.bar a').hidden = !back
  $('.bar h1').textContent = title
  $('.bar a').href = `#${back ?? '/'}`
  panel.replaceChildren()
  panel.scrollTop = 0
  cube.reset()
  leave = show({ cube, panel, stage, go, quiet }) ?? null
  // The button or link that led here is gone, and the keyboard focus with it.
  if (!focused.isConnected || focused.hidden) {
    const next = panel.querySelector(WAY_ON) ?? $('.bar h1')
    next.focus({ preventScroll: true })
  }
}

if (cube) {
  window.addEventListener('hashchange', open)
  open()
}

if ('serviceWorker' in navigator && window.isSecureContext) {
  // Not every browser allows it, for example in a private window.
  // Then the app only works with a network.
  navigator.serviceWorker.register('./sw.js').catch(() => {})
  // The recordings come after the app itself, so they never hold up its installation.
  navigator.serviceWorker.ready.then(storeClips)
}
