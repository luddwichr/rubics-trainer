// The way through all stations, and the station itself: some pages of story, then an exercise.

import { Game } from '../game.js'
import { FIRST_MEETING, LESSONS, exerciseFor } from '../lessons.js'
import { TRICKS } from '../solver.js'
import { starsWon, winStar } from '../store.js'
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

function stationEntry(number, { isNext, isWon }) {
  const { title, short } = STATIONS[number]
  return el(
    'li',
    { class: isNext ? 'next' : '' },
    el(
      'a',
      { href: `#/lernen/${number}` },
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
      go(`/lernen/${number}/ueben`)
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
  open(0)
}

export function showExercise(app, number) {
  const { cube, panel, go } = app
  const newCube = () => exerciseFor(number - 1)
  const isLast = number === LESSONS.length
  const game = new Game(
    { cube, panel },
    {
      state: newCube(),
      goal: number,
      idleText: () => [SAY.yourTurn, LESSONS[number - 1].goal],
      doneText: () => (isLast ? SAY.lastStarWon : SAY.starWon),
      onDone: () => {
        winStar(number)
        confetti()
      },
      doneButtons: () => [
        isLast
          ? button('Zu deinem Würfel', () => go('/mein-wuerfel'), { kind: 'main call', iconName: 'camera' })
          : button('Nächste Station', () => go(`/lernen/${number + 1}`), { kind: 'main call', iconName: 'next' }),
        button('Noch einmal', () => game.start(newCube()), { iconName: 'again' }),
      ],
      moreButtons: () => [button('Erklären', () => go(`/lernen/${number}`), { iconName: 'question' })],
    },
  )
  return () => game.stop()
}
