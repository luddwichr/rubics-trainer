// The way through all stations, and the station itself: some pages of story, then an exercise.

import { Game } from '../game.js'
import { FIRST_MEETING, LESSONS, exerciseFor } from '../lessons.js'
import { TRICKS } from '../solver.js'
import { forgetPlace, keepExercise, keepPage, placeIn, starsWon, winStar } from '../store.js'
import { SAY, TRICK_NAMES } from '../texts.js'
import {
  button,
  buttons,
  confetti,
  el,
  icon,
  linkButton,
  moveStrip,
  roofPictures,
  showMoves,
  speech,
  star,
  toolbar,
} from '../ui.js'

const STATIONS = [FIRST_MEETING, ...LESSONS]
export const isStation = (number) => Number.isInteger(number) && number >= 0 && number < STATIONS.length
export const stationTitle = (number) => STATIONS[number].title
const exercisePath = (number) => `/lernen/${number}/ueben`

function stationEntry(number, { isNext, isWon }) {
  const { title, short } = STATIONS[number]
  const path = placeIn(number).exercise ? exercisePath(number) : `/lernen/${number}`
  return el(
    'li',
    { class: isNext ? 'next' : '' },
    el(
      'a',
      { href: `#${path}` },
      el('span', { class: 'number', 'aria-hidden': 'true' }, number === 0 ? icon('next') : String(number)),
      el('span', { class: 'station-text' }, el('strong', {}, title), el('span', {}, short)),
      star(isWon),
    ),
  )
}

export function showJourney({ cube, panel }) {
  const won = starsWon()
  const next = STATIONS.findIndex((_, i) => !won.includes(i))
  const all = next < 0
  cube.setState(STATIONS[all ? 0 : next].pages[0].cube)
  cube.spinning = true
  panel.append(
    speech(all ? SAY.journeyDone : won.length ? SAY.journeyGoOn : SAY.journeyStart),
    el(
      'ol',
      { class: 'stations' },
      STATIONS.map((_, i) => stationEntry(i, { isNext: i === next, isWon: won.includes(i) })),
    ),
    buttons(linkButton('Merkzettel', '#/merkzettel', { iconName: 'list' })),
  )
}

const pageDots = (index, count) =>
  el(
    'ol',
    { class: 'dots', 'aria-label': `Seite ${index + 1} von ${count}` },
    Array.from({ length: count }, (_, i) => el('li', { class: i === index ? 'now' : '' })),
  )

export function showStation({ cube, panel, go }, number) {
  const { pages } = STATIONS[number]
  const { exercise, page: lastPage = 0 } = placeIn(number)
  let index = 0
  let done = 0
  cube.accepts = (move) => pages[index].moves?.[done] === move
  cube.onMove = () => {
    done++
    render()
  }

  async function turn() {
    if (!cube.isBusy && (await cube.play([pages[index].moves[done]]))) {
      cube.onMove()
    }
  }
  function open(page) {
    index = page
    done = 0
    if (!exercise) {
      keepPage(number, page)
    }
    panel.scrollTop = 0
    cube.halt()
    cube.setState(pages[index].cube)
    cube.look(pages[index].fromBelow)
    render()
  }
  function goBack() {
    if (index > 0) {
      open(index - 1)
    } else {
      go('/lernen')
    }
  }
  function goOn() {
    if (index < pages.length - 1) {
      open(index + 1)
    } else if (number === 0) {
      winStar(0)
      confetti()
      go('/lernen/1')
    } else {
      go(exercisePath(number))
    }
  }

  function render() {
    const { text, moves = [], piece, stickers, pictures, trick } = pages[index]
    const isTurning = done < moves.length
    const isLast = index === pages.length - 1
    const nextKind = isTurning ? 'plain' : moves.length ? 'main call' : 'main'
    const next = button(isLast && number ? 'Jetzt du!' : 'Weiter', goOn, { kind: nextKind, iconName: 'next' })
    const words = speech(text, () => !moves.length && next.classList.add('call'))
    const turns = moves.length ? moveStrip(moves, done, TRICKS[trick]?.length) : ''
    cube.canTurn = isTurning
    cube.point({ piece, stickers, arrow: moves[done] })
    panel.replaceChildren(
      pageDots(index, pages.length),
      // The whole trick comes first, so that it is in sight before the first turn.
      ...(trick
        ? [el('h2', {}, TRICK_NAMES[trick]), turns, words]
        : [words, pictures ? roofPictures(pictures) : '', turns]),
      toolbar(
        button('Zurück', goBack, { iconName: 'back' }),
        isTurning
          ? [button('Dreh!', turn, { kind: 'main', iconName: 'turn' }), next]
          : [next, moves.length > 0 && button('Noch einmal', () => open(index), { iconName: 'again' })],
      ),
    )
    if (done) {
      showMoves(panel)
    }
  }
  // A new version of the app can have fewer pages.
  open(Math.min(lastPage, pages.length - 1))
}

export function showExercise(app, number) {
  const { cube, panel, go } = app
  const newExercise = () => {
    const exercise = { state: exerciseFor(number - 1) }
    keepExercise(number, exercise)
    return exercise
  }
  const restart = () => {
    cube.halt()
    cube.look()
    game.start(newExercise().state)
  }
  const { state, guide } = placeIn(number).exercise ?? newExercise()
  const isLast = number === LESSONS.length
  const game = new Game(
    { cube, panel },
    {
      state,
      saved: guide,
      goal: number,
      idleText: () => [SAY.yourTurn, LESSONS[number - 1].goal],
      doneText: () => (isLast ? SAY.lastStarWon : SAY.starWon),
      onChange: (now, copy) => (copy.finished ? forgetPlace() : keepExercise(number, { state: now, guide: copy })),
      onDone: () => {
        winStar(number)
        confetti()
      },
      doneButtons: () => [
        isLast
          ? button('Zu deinem Würfel', () => go('/mein-wuerfel'), { kind: 'main call', iconName: 'camera' })
          : button('Nächste Station', () => go(`/lernen/${number + 1}`), { kind: 'main call', iconName: 'next' }),
        button('Noch einmal', restart, { iconName: 'again' }),
      ],
      moreButtons: () => [
        button('Erklären', () => go(`/lernen/${number}`), { iconName: 'question' }),
        button('Neu anfangen', restart, { iconName: 'again' }),
      ],
    },
  )
  return () => game.stop()
}
