// A real cube comes into the app: show it to the camera or paint it, check it, then solve it together.

import {
  B,
  COLORS,
  D,
  F,
  L,
  R,
  SOLVED,
  U,
  apply,
  findProblem,
  followArrow,
  isSolved,
  sideOf,
  solvedCube,
  turnToShow,
} from '../cube.ts'
import type { Color, FACES, Move } from '../cube.ts'
import { addPhoto, blankDraft, isComplete, isSideComplete, paintSticker } from '../draft.ts'
import type { Draft } from '../draft.ts'
import { Game } from '../game.ts'
import { PICTURE_SIZE, guessColor, measureStickers } from '../scan-colors.ts'
import { skipReading } from '../speech.ts'
import { load, myCenters, save } from '../store.ts'
import type { SavedCube } from '../store.ts'
import { COLOR_NAMES, SAY, problemText, shotText } from '../texts.ts'
import { button, buttons, confetti, el, focusMain, keepFocus, speech, strip, toolbar } from '../ui.ts'
import type { App, Leave } from '../view.ts'

/** The view has several parts, which open each other. Args: what a part gets from the one before it */
type Part<Args extends unknown[]> = (app: PartApp, ...args: Args) => Leave | void
interface PartApp extends App {
  open: <Args extends unknown[]>(part: Part<Args>, ...args: Args) => void
}

/**
 * The sides in the order in which the user shows them.
 * Every side is held just as the state expects it.
 */
const SHOTS: { face: (typeof FACES)[number]; moves: Move[] }[] = [
  { face: F, moves: [] },
  { face: R, moves: ['y'] },
  { face: B, moves: ['y'] },
  { face: L, moves: ['y'] },
  { face: U, moves: ['y', "x'"] },
  { face: D, moves: ['x', 'x'] },
]

export function showMyCube(app: App): Leave {
  let stopPart: Leave | null = null
  const open: PartApp['open'] = (part, ...args) => {
    stopPart?.()
    app.quiet()
    app.cube.reset()
    keepFocus(app.panel, () => {
      app.panel.replaceChildren()
      app.panel.scrollTop = 0
      stopPart = part({ ...app, open }, ...args) ?? null
    })
  }
  const draft = load('draft')
  const saved = load('mine')
  if (draft) {
    open(askToPaintOn, draft)
  } else if (saved) {
    open(askToGoOn, saved)
  } else {
    open(welcome)
  }
  return () => stopPart?.()
}

function welcome({ cube, panel, open }: PartApp) {
  const draft = blankDraft(myCenters())
  cube.setState(draft.state)
  cube.spinning = true
  panel.append(
    speech(SAY.myCube),
    buttons(
      button('Kamera', () => open(scan, draft), { kind: 'main', iconName: 'camera' }),
      button('Selbst anmalen', () => open(paint, draft), { iconName: 'brush' }),
    ),
    el(
      'p',
      { class: 'small' },
      'Hat dein Würfel andere Farben? Wähle die Farben in den ',
      el('a', { href: '#/einstellungen' }, 'Einstellungen'),
      '.',
    ),
    el('p', { class: 'small' }, 'Die Kamera-Bilder bleiben auf diesem Gerät. Niemand sonst kann die Bilder sehen.'),
  )
}

function askToPaintOn({ cube, panel, open }: PartApp, draft: Draft) {
  const startAgain = () => {
    save('draft', null)
    open(welcome)
  }
  cube.setState(draft.state)
  panel.append(
    speech(SAY.myCubeFromBefore),
    buttons(
      button('Weiter', () => open(paint, draft), { kind: 'main', iconName: 'next' }),
      button('Neu anfangen', startAgain, { iconName: 'again' }),
    ),
  )
}

function askToGoOn({ cube, panel, open }: PartApp, saved: SavedCube) {
  cube.setState(saved.state)
  panel.append(
    speech(SAY.myCubeGoOn),
    buttons(
      button('Weiter', () => open(solveTogether, saved), { kind: 'main', iconName: 'next' }),
      button('Neu anfangen', () => open(welcome), { iconName: 'again' }),
    ),
  )
}

/* Camera */

/** After this many starts in a row without a photo, the camera counts as broken. */
const MOST_STARTS = 3
/** How long the picture of an allowed camera may take, in milliseconds */
const LONGEST_START = 5000

/** Measures the nine stickers inside the grid. */
function measure(video: HTMLVideoElement, grid: HTMLElement, context: CanvasRenderingContext2D) {
  const { clientWidth, clientHeight, videoWidth, videoHeight } = video
  if (!videoWidth || !clientWidth) {
    return null
  }
  // The video covers its box, so some of it is cut off.
  const zoom = Math.max(clientWidth / videoWidth, clientHeight / videoHeight)
  const size = grid.offsetWidth / zoom
  context.drawImage(
    video,
    (videoWidth - size) / 2,
    (videoHeight - size) / 2,
    size,
    size,
    0,
    0,
    PICTURE_SIZE,
    PICTURE_SIZE,
  )
  return measureStickers(context.getImageData(0, 0, PICTURE_SIZE, PICTURE_SIZE).data)
}

function scan({ panel, stage, open }: PartApp, before: Draft): Leave {
  const video = el('video', { playsinline: true, autoplay: true })
  video.muted = true
  const cells = Array.from({ length: 9 }, () => el('i', { 'data-testid': 'camera-sticker' }))
  const grid = el('div', { class: 'grid', 'aria-hidden': 'true' }, cells)
  const layer = el('div', { class: 'camera' }, video, grid)
  const canvas = el('canvas', { width: PICTURE_SIZE, height: PICTURE_SIZE })
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const centers = myCenters()
  const nextOpenSide = () => SHOTS.findIndex(({ face }) => !isSideComplete(draft, face))
  let draft = before
  // -1 for a complete cube, until the user has chosen a side.
  // Otherwise the photo of another side could replace the first one.
  let index = nextOpenSide()
  let stream: MediaStream | null = null
  let isStarting = false
  let starts = 0
  let isReady = false // whether the user can take photos
  let stopped = false
  stage.append(layer)

  /** A camera that has stopped leaves its last picture on the page, which must not count as a photo. */
  const isLive = () => Boolean(stream?.active) && !stream?.getVideoTracks()[0]?.muted && !video.paused
  const look = () => (isLive() ? measure(video, grid, context) : null)

  const timer = setInterval(() => {
    const colors = look()
    colors?.forEach((rgb, i) => {
      cells[i]!.className = guessColor(rgb)
    })
  }, 200)

  const stop = () => {
    stopped = true
    clearInterval(timer)
    document.removeEventListener('visibilitychange', comeBack)
    stream?.getTracks().forEach((track) => track.stop())
    layer.remove()
  }

  function shoot() {
    const shot = SHOTS[index]
    const colors = look()
    if (!shot || !colors) {
      return
    }
    draft = addPhoto(draft, shot.face, colors)
    save('draft', draft)
    starts = 0
    layer.classList.remove('flash')
    void layer.offsetWidth // restarts the animation
    layer.classList.add('flash')
    if (isComplete(draft)) {
      open(paint, draft)
      return
    }
    index = nextOpenSide()
    render()
  }

  function shotButton(face: number, i: number) {
    return el(
      'button',
      {
        type: 'button',
        class: i === index ? 'now' : '',
        'aria-label': `Seite ${COLOR_NAMES[centers[face]!]}${isSideComplete(draft, face) ? ', fertig' : ''}`,
        onclick: () => {
          index = i
          render()
        },
      },
      sideOf(draft.state, face).map((color) => el('i', { class: color === 'x' ? '' : color })),
    )
  }

  function render() {
    const chosen = SHOTS[index]
    keepFocus(panel, () =>
      panel.replaceChildren(
        speech(chosen ? shotText(chosen.face, centers[chosen.face]!) : SAY.chooseSide),
        chosen?.moves.length ? strip(chosen.moves, () => 'now') : '',
        el(
          'p',
          { class: 'small' },
          'Halte die Seite genau in das Gitter. Viel Licht hilft. Die Farben sollen aber nicht glänzen.',
        ),
        el(
          'ol',
          { class: 'shots', 'aria-label': 'Deine Fotos' },
          SHOTS.map((shot, i) => el('li', {}, shotButton(shot.face, i))),
        ),
        toolbar(
          button('Foto', shoot, { kind: 'main', iconName: 'camera', disabled: !chosen }),
          button('Anmalen', () => open(paint, draft), { iconName: 'brush' }),
        ),
      ),
    )
  }

  async function connect() {
    const wanted = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    stream = await navigator.mediaDevices.getUserMedia({ video: wanted, audio: false })
    if (stopped) {
      stop()
      return
    }
    stream.getVideoTracks()[0]!.addEventListener('ended', goOn)
    video.srcObject = stream
  }

  async function playVideo() {
    const tooLong = new Promise((_, reject) => setTimeout(reject, LONGEST_START, new Error('No picture')))
    try {
      await Promise.race([video.play(), tooLong])
    } catch (error) {
      // The system can pause the video or take the camera away while it starts.
      const isAborted = error instanceof DOMException && error.name === 'AbortError'
      if (!isAborted && stream?.active) {
        throw error
      }
    }
  }

  /** Resolves to whether the user allows a camera and it works. */
  async function startCamera() {
    try {
      if (!stream?.active) {
        await connect()
      }
      if (!stopped) {
        await playVideo()
      }
      return true
    } catch {
      return false
    }
  }

  function comeBack() {
    starts = 0
    goOn()
  }

  /** Starts the camera, also again after it or its video has stopped, for example because the phone was locked. */
  async function goOn() {
    if (stopped || document.hidden || isStarting || isLive()) {
      return
    }
    isStarting = true
    starts++
    const works = starts <= MOST_STARTS && (await startCamera())
    isStarting = false
    if (stopped || (!works && document.hidden)) {
      return
    }
    if (!works) {
      open(noCamera, draft)
      focusMain(panel)
    } else if (!stream?.active || video.paused) {
      goOn()
    } else if (!isReady) {
      isReady = true
      render()
      // While the app asked for the camera, "Vorlesen" was the only button that could have the focus.
      focusMain(panel)
    }
  }
  panel.append(speech(SAY.askForCamera))
  document.addEventListener('visibilitychange', comeBack)
  goOn()
  return stop
}

function noCamera({ cube, panel, open }: PartApp, draft: Draft) {
  cube.setState(solvedCube(myCenters()))
  panel.append(
    speech(SAY.noCamera),
    buttons(
      button('Selbst anmalen', () => open(paint, draft), { kind: 'main', iconName: 'brush' }),
      button('Noch einmal', () => open(scan, draft), { iconName: 'again' }),
    ),
  )
}

/* Painting */

function paint({ cube, panel, open, quiet }: PartApp, before: Draft): Leave {
  let draft = before
  // For every sticker of the cube on the page, which one of the draft it is
  let places: readonly number[] = [...SOLVED.keys()]
  let color: Color = 'w'
  // The sticker that the keyboard paints, once an arrow key was pressed
  let marked: number | null = null
  // After "Fertig" has refused the cube, its wrong pieces blink until the user paints.
  let isRefused = false
  // Whether "Fertig" was pressed while the cube was turning
  let isCheckWaiting = false
  const startText = isComplete(draft) ? SAY.checkScan : SAY.paint
  let text = startText
  cube.setState(draft.state)
  cube.accepts = null
  cube.onTap = (index) => {
    if (index % 9 !== 4) {
      paintAt(index)
    }
  }
  // Only for swipes, because turnWhole does not call it
  cube.onMove = moveAlong
  document.addEventListener('keydown', onKey)

  /** The stickers of the draft and the wrong pieces have to follow every turn of the whole cube. */
  function moveAlong(move: Move) {
    places = apply(places, [move])
    showMarks()
  }

  function paintAt(index: number) {
    if (wrongStickers().length) {
      stopTalkingAboutPieces()
    }
    isRefused = false
    draft = paintSticker(draft, places[index]!, color)
    save('draft', draft)
    cube.setState(places.map((place) => draft.state[place]!))
    showMarks()
    render()
  }

  /** The text about blinking pieces is wrong once they stop, but the user already knows the one from the start. */
  function stopTalkingAboutPieces() {
    quiet()
    text = startText
    skipReading([text])
  }

  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return
    }
    const next = followArrow(marked ?? F * 9, e.key)
    const picked = COLORS[Number(e.key) - 1]
    if (next) {
      // Otherwise the panel scrolls.
      e.preventDefault()
      moveMark(next)
    } else if (picked && marked !== null && !cube.isBusy) {
      color = picked
      paintAt(marked)
    }
  }

  async function moveMark({ sticker, turn }: NonNullable<ReturnType<typeof followArrow>>) {
    if (cube.isBusy) {
      return
    }
    if (marked === null) {
      marked = F * 9
      showMarks()
      return
    }
    marked = sticker
    if (turn) {
      await turnWhole(turn, 260)
    } else {
      showMarks()
    }
  }

  function wrongStickers() {
    const problem = isRefused ? findProblem(cube.state) : null
    return problem && 'stickers' in problem ? problem.stickers : []
  }

  function showMarks() {
    cube.point({ stickers: marked === null ? wrongStickers() : [marked, ...wrongStickers()] })
  }

  /** Turns the whole cube if all wrong pieces are out of sight. */
  function bringWrongPiecesToSight() {
    const stickers = wrongStickers()
    if (!stickers.length || cube.shows(stickers)) {
      return
    }
    const turn = turnToShow(stickers)
    if (turn) {
      turnWhole(turn)
    } else {
      cube.look()
    }
  }

  /** Hides the mark of the keyboard meanwhile, because it stays in front while the stickers move on. */
  async function turnWhole(move: Move, duration?: number) {
    cube.point({ stickers: wrongStickers() })
    if (!(await cube.play([move], duration))) {
      return
    }
    moveAlong(move)
    if (isCheckWaiting) {
      isCheckWaiting = false
      check()
    }
  }

  function check() {
    if (cube.isBusy) {
      isCheckWaiting = true
      return
    }
    const problem = findProblem(cube.state)
    if (problem) {
      text = problemText(problem)
      // So that the same problem is read out again
      quiet()
      render()
      refuse()
      isRefused = true
      showMarks()
      bringWrongPiecesToSight()
    } else {
      save('draft', null)
      open(solveTogether, { state: cube.state })
    }
  }
  /** The button is new after every render, so the animation starts again each time. */
  function refuse() {
    panel.querySelector('.main')!.classList.add('refused')
    // iPhones and some browsers cannot vibrate.
    navigator.vibrate?.([60, 40, 60])
  }
  async function flip() {
    if (!cube.isBusy) {
      await turnWhole('x2')
    }
  }
  function colorButton(c: Color) {
    const count = cube.state.filter((s) => s === c).length
    return el(
      'button',
      {
        type: 'button',
        class: `${c}${c === color ? ' now' : ''}`,
        'aria-pressed': String(c === color),
        'aria-label': `${COLOR_NAMES[c]}, ${count}`,
        'data-name': COLOR_NAMES[c],
        onclick: () => {
          color = c
          render()
        },
      },
      String(count),
    )
  }
  function render() {
    keepFocus(panel, () =>
      panel.replaceChildren(
        speech(text),
        el('div', { class: 'palette', role: 'group', 'aria-label': 'Farben' }, COLORS.map(colorButton)),
        el('p', { class: 'small' }, 'Jede Farbe gibt es genau 9 Mal.'),
        el(
          'p',
          { class: 'small keyboard-hint' },
          'Mit der Tastatur: Die Pfeiltasten suchen ein Feld. Die Tasten 1 bis 6 malen das Feld an. Taste 1 ist Gelb. Taste 6 ist Rot.',
        ),
        toolbar(
          button('Umdrehen', flip, { iconName: 'flip' }),
          button('Fertig', check, { kind: 'main', iconName: 'check' }),
          button('Kamera', () => open(scan, draft), { iconName: 'camera' }),
        ),
      ),
    )
  }
  render()
  return () => document.removeEventListener('keydown', onKey)
}

/* Solving */

function solveTogether({ cube, panel, open, go }: PartApp, { state, guide }: SavedCube): Leave {
  save('mine', isSolved(state) ? null : { state, guide })
  const game = new Game(
    { cube, panel },
    {
      state,
      saved: guide,
      always: true,
      path: true,
      idleText: () => [],
      doneText: () => SAY.myCubeDone,
      onChange: (now, copy) => save('mine', { state: now, guide: copy }),
      onDone: () => {
        save('mine', null)
        confetti()
      },
      doneButtons: () => [
        button('Noch ein Würfel', () => open(welcome), { kind: 'main', iconName: 'camera' }),
        button('Alles lernen', () => go('/lernen'), { iconName: 'bulb' }),
      ],
    },
  )
  return () => game.stop()
}
