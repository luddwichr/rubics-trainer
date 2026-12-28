// The way through all stations, and the station itself: some pages of story, then an exercise.

import { Game } from '../game.ts'
import { FIRST_MEETING, LESSONS, SHORTCUT, exerciseFor } from '../lessons.ts'
import type { Station } from '../lessons.ts'
import { TRICK_PARTS } from '../solver.ts'
import { forgetPlace, keepExercise, keepPage, placeIn, smilesWon, starsWon, winSmile, winStar } from '../store.ts'
import type { Exercise } from '../store.ts'
import { SAY, TRICK_NAMES } from '../texts.ts'
import {
  button,
  confetti,
  el,
  icon,
  keepFocus,
  moveStrip,
  roofPictures,
  showMoves,
  speech,
  star,
  toolbar,
} from '../ui.ts'
import type { App, Leave } from '../view.ts'

const WITH_STAR: Station[] = [FIRST_MEETING, ...LESSONS]
const STATIONS: Station[] = [...WITH_STAR, SHORTCUT]
export const hasExercise = (number: number) => number > 0 && number <= LESSONS.length
export const isStation = (number: number) => Number.isInteger(number) && number >= 0 && number < STATIONS.length
export const stationTitle = (number: number) => `${hasExercise(number) ? `${number}. ` : ''}${STATIONS[number]!.title}`
const exercisePath = (number: number) => `/lernen/${number}/ueben`

function stationEntry(
  { title, short }: Station,
  number: number,
  { isNext, isWon, smiles }: { isNext: boolean; isWon: boolean; smiles: boolean },
) {
  const path = placeIn(number).exercise ? exercisePath(number) : `/lernen/${number}`
  return el(
    'li',
    { class: isNext ? 'next' : '' },
    el(
      'a',
      { href: `#${path}` },
      el(
        'span',
        { class: 'number', 'aria-hidden': 'true' },
        hasExercise(number) ? String(number) : icon(number ? 'bulb' : 'next'),
      ),
      el('span', { class: 'station-text' }, el('strong', {}, title), el('span', {}, short)),
      number < WITH_STAR.length && star(isWon, smiles),
    ),
  )
}

export function showJourney({ cube, panel }: App) {
  const won = starsWon()
  const smiling = smilesWon()
  // The first meeting has no exercise, so its star always smiles.
  const smiles = (number: number) => (hasExercise(number) ? smiling : won).includes(number)
  const next = WITH_STAR.findIndex((_, i) => !won.includes(i))
  const all = next < 0
  cube.setState(STATIONS[all ? 0 : next]!.pages[0]!.cube)
  cube.spinning = true
  panel.append(
    speech(all ? SAY.journeyDone : won.length ? SAY.journeyGoOn : SAY.journeyStart),
    el(
      'ol',
      { class: 'stations' },
      STATIONS.map((station, i) =>
        stationEntry(station, i, { isNext: i === next, isWon: won.includes(i), smiles: smiles(i) }),
      ),
    ),
  )
  panel.querySelector('.next')?.scrollIntoView({ block: 'nearest' })
}

const pageDots = (index: number, count: number) =>
  el(
    'ol',
    { class: 'dots', 'aria-label': `Seite ${index + 1} von ${count}` },
    Array.from({ length: count }, (_, i) => el('li', { class: i === index ? 'now' : '' })),
  )

export function showStation({ cube, panel, go }: App, number: number) {
  const { pages } = STATIONS[number]!
  const { exercise, page: lastPage = 0 } = placeIn(number)
  const lastLabel = hasExercise(number) ? 'Jetzt du!' : number ? 'Fertig' : 'Weiter'
  let index = 0
  let done = 0
  const currentPage = () => pages[index]!
  const nextMove = () => currentPage().moves?.[done]
  const countMove = () => {
    done++
    render()
  }
  cube.accepts = (move) => nextMove() === move
  cube.onMove = countMove

  async function turn() {
    const move = nextMove()
    if (move && !cube.isBusy && (await cube.play([move]))) {
      countMove()
    }
  }
  function open(page: number) {
    index = page
    done = 0
    if (!exercise) {
      keepPage(number, page)
    }
    panel.scrollTop = 0
    cube.halt()
    cube.setState(currentPage().cube)
    cube.look(currentPage().fromBelow)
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
    } else if (hasExercise(number)) {
      go(exercisePath(number))
    } else {
      forgetPlace()
      go('/lernen')
    }
  }

  function render() {
    const { text, moves = [], piece, stickers, pictures, trick } = currentPage()
    const isTurning = done < moves.length
    const isLast = index === pages.length - 1
    const nextKind = isTurning ? 'plain' : moves.length ? 'main call' : 'main'
    const next = button(isLast ? lastLabel : 'Weiter', goOn, { kind: nextKind, iconName: 'next' })
    const words = speech(text, () => !moves.length && next.classList.add('call'))
    const turns = moves.length ? moveStrip(moves, done, trick && TRICK_PARTS[trick]) : ''
    cube.canTurn = isTurning
    cube.point({ piece, stickers, arrow: moves[done] })
    keepFocus(panel, () =>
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
      ),
    )
    if (done) {
      showMoves(panel)
    }
  }
  // A new version of the app can have fewer pages.
  open(Math.min(lastPage, pages.length - 1))
}

export function showExercise({ cube, panel, go }: App, number: number): Leave {
  const makeExercise = (): Exercise => {
    const made = { state: exerciseFor(number - 1) }
    keepExercise(number, made)
    return made
  }
  let exercise = placeIn(number).exercise ?? makeExercise()
  const keep = (changed: Exercise) => {
    exercise = changed
    keepExercise(number, exercise)
  }
  const restart = () => {
    cube.halt()
    cube.look()
    exercise = makeExercise()
    game.start(exercise.state)
  }
  function doneText() {
    const praise = isLast ? SAY.lastStarWon : SAY.starWon
    if (!exercise.usedTip) {
      return [praise, SAY.wonAlone]
    }
    return smilesWon().includes(number) ? praise : [praise, SAY.tryAlone]
  }
  const isLast = number === LESSONS.length
  const game = new Game(
    { cube, panel },
    {
      state: exercise.state,
      saved: exercise.guide,
      goal: number,
      idleText: () => [SAY.yourTurn, LESSONS[number - 1]!.goal],
      doneText,
      onTip: () => keep({ ...exercise, usedTip: true }),
      onChange: (state, guide) => (guide.finished ? forgetPlace() : keep({ ...exercise, state, guide })),
      onDone: () => {
        winStar(number)
        if (!exercise.usedTip) {
          winSmile(number)
        }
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
