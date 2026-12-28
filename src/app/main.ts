import { addButterfly } from './butterfly.ts'
import { CubeView } from './cube-view.ts'
import { addRaven } from './raven.ts'
import { readOutAfterTaps, storeClips } from './speech.ts'
import { SAY } from './texts.ts'
import { speech } from './ui.ts'
import { showAbout } from './views/about.ts'
import { showCheatsheet } from './views/cheatsheet.ts'
import { showHome } from './views/home.ts'
import { hasExercise, isStation, showExercise, showJourney, showStation, stationTitle } from './views/journey.ts'
import { showMyCube } from './views/my-cube.ts'
import { showPlay } from './views/play.ts'
import { showSettings } from './views/settings.ts'
import type { App, Leave } from './view.ts'

interface Route {
  /** The name of the view for the CSS */
  name: string
  show: (app: App) => Leave | void
  title: string
  /** Where the back button leads. The start page has none. */
  back?: string
}

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const panel = $('.panel')
const stage = $('.stage')
const backLink = $<HTMLAnchorElement>('.bar a')
const heading = $('.bar h1')
const quiet = addRaven(stage)
addButterfly($('.butterfly-path'))
readOutAfterTaps()

/** Which view belongs to the address */
function route(path: string): Route {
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
  const views = new Map<string, Route>([
    ['lernen', { name: 'journey', show: showJourney, title: 'Lernen', back: '/' }],
    ['merkzettel', { name: 'sheet', show: showCheatsheet, title: 'Merkzettel', back: '/' }],
    ['spielen', { name: 'game', show: showPlay, title: 'Spielen', back: '/' }],
    ['mein-wuerfel', { name: 'game', show: showMyCube, title: 'Mein Würfel', back: '/' }],
    ['einstellungen', { name: 'settings', show: showSettings, title: 'Einstellungen', back: '/' }],
    ['ueber', { name: 'about', show: showAbout, title: 'Über die App', back: '/' }],
  ])
  return views.get(part ?? '') ?? { name: 'home', show: showHome, title: 'Die Würfelmaus' }
}

function makeCube() {
  try {
    return new CubeView($<HTMLCanvasElement>('#cube'))
  } catch {
    return null
  }
}

/** Where the user most likely goes on: the main button, the next station, or the first entry of the start page */
const WAY_ON = '.main, .next a, .choice'

const pathOf = (url: string) => new URL(url).hash.slice(1) || '/'

/** Goes back to a view that is already in the history, so that the back button of the browser does not lead down again. */
function go(path: string) {
  const { navigation } = window
  // Older browsers cannot look into their history, so they always add an entry.
  if (!navigation) {
    location.hash = `#${path}`
    return
  }
  // The history can also hold other pages of the same server.
  const isView = ({ url }: NavigationHistoryEntry) =>
    url !== null && url.split('#')[0] === location.href.split('#')[0] && pathOf(url) === path
  const entry = navigation.entries().slice(0, navigation.currentEntry!.index).findLast(isView)
  if (entry) {
    navigation.traverseTo(entry.key)
  } else {
    const isWayUp = route(pathOf(location.href)).back === path
    navigation.navigate(`#${path}`, { history: isWayUp ? 'replace' : 'auto' })
  }
}

let leave: Leave | null = null
function open(cube: CubeView) {
  const focused = document.activeElement
  leave?.()
  quiet()
  const { name, show, title, back } = route(pathOf(location.href))
  document.body.dataset['view'] = name
  document.title = name === 'home' ? title : `${title} – Die Würfelmaus`
  backLink.hidden = !back
  heading.textContent = title
  backLink.href = `#${back ?? '/'}`
  panel.replaceChildren()
  panel.scrollTop = 0
  cube.reset()
  leave = show({ cube, panel, stage, go, quiet }) ?? null
  // The button or link that led here is gone, and the keyboard focus with it.
  if (!focused?.isConnected || (focused instanceof HTMLElement && focused.hidden)) {
    const next = panel.querySelector<HTMLElement>(WAY_ON) ?? heading
    next.focus({ preventScroll: true })
  }
}

const cube = makeCube()
if (cube) {
  window.addEventListener('hashchange', () => open(cube))
  backLink.addEventListener('click', (e) => {
    // With these keys the link opens in a new tab or window.
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault()
      go(pathOf(backLink.href))
    }
  })
  open(cube)
} else {
  panel.replaceChildren(speech(SAY.cannotDraw))
}

// The dev server has no service worker, so a reload always shows the newest code.
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  // Not every browser allows it, for example in a private window.
  // Then the app only works with a network.
  navigator.serviceWorker.register('./sw.js').catch(() => {})
  // The recordings come after the app itself, so they never hold up its installation.
  navigator.serviceWorker.ready.then(storeClips)
}
