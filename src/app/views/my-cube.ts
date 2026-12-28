// A real cube comes into the app: show it to the camera or paint it, check it, then solve it together.

import { B, COLORS, D, F, FACES, L, R, U, blankCube, findProblem, followArrow, isSolved, solvedCube } from '../cube.ts'
import type { Color, Move, State } from '../cube.ts'
import { Game } from '../game.ts'
import { PICTURE_SIZE, guessColor, measureStickers, readColors, straighten } from '../scan-colors.ts'
import type { Rgb } from '../scan-colors.ts'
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
  const saved = load('mine')
  if (saved) {
    open(askToGoOn, saved)
  } else {
    open(welcome)
  }
  return () => stopPart?.()
}

function welcome({ cube, panel, open }: PartApp) {
  cube.setState(blankCube(myCenters()))
  cube.spinning = true
  panel.append(
    speech(SAY.myCube),
    buttons(
      button('Kamera', () => open(scan), { kind: 'main', iconName: 'camera' }),
      button('Selbst anmalen', () => open(paint), { iconName: 'brush' }),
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

/** The colors of all photos in the order of the stickers */
const inStickerOrder = (shots: readonly Rgb[][]) =>
  FACES.flatMap((face) => shots[SHOTS.findIndex((shot) => shot.face === face)]!)

function scan({ panel, stage, open }: PartApp): Leave {
  const video = el('video', { playsinline: true, autoplay: true })
  video.muted = true
  const cells = Array.from({ length: 9 }, () => el('i', { 'data-testid': 'camera-sticker' }))
  const grid = el('div', { class: 'grid', 'aria-hidden': 'true' }, cells)
  const layer = el('div', { class: 'camera' }, video, grid)
  const canvas = el('canvas', { width: PICTURE_SIZE, height: PICTURE_SIZE })
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const centers = myCenters()
  const shots: (Rgb[] | null)[] = SHOTS.map(() => null)
  let index = 0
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
    const colors = look()
    if (!colors) {
      return
    }
    shots[index] = colors
    starts = 0
    layer.classList.remove('flash')
    void layer.offsetWidth // restarts the animation
    layer.classList.add('flash')
    if (shots.every((shot) => shot !== null)) {
      open(paint, straighten(readColors(inStickerOrder(shots), centers)))
      return
    }
    index = shots.indexOf(null)
    render()
  }

  function shotButton(color: Color, i: number) {
    const shot = shots[i]
    return el(
      'button',
      {
        type: 'button',
        class: i === index ? 'now' : '',
        'aria-label': `Seite ${COLOR_NAMES[color]}${shot ? ', fertig' : ''}`,
        onclick: () => {
          index = i
          render()
        },
      },
      Array.from({ length: 9 }, (_, k) => el('i', { class: k === 4 ? color : shot ? guessColor(shot[k]!) : '' })),
    )
  }

  function render() {
    const { face, moves } = SHOTS[index]!
    keepFocus(panel, () =>
      panel.replaceChildren(
        speech(shotText(face, centers[face]!)),
        moves.length ? strip(moves, () => 'now') : '',
        el(
          'p',
          { class: 'small' },
          'Halte die Seite genau in das Gitter. Viel Licht hilft. Die Farben sollen aber nicht glänzen.',
        ),
        el(
          'ol',
          { class: 'shots', 'aria-label': 'Deine Fotos' },
          SHOTS.map((shot, i) => el('li', {}, shotButton(centers[shot.face]!, i))),
        ),
        toolbar(
          button('Foto', shoot, { kind: 'main', iconName: 'camera' }),
          button('Anmalen', () => open(paint), { iconName: 'brush' }),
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
      open(noCamera)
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

function noCamera({ cube, panel, open }: PartApp) {
  cube.setState(solvedCube(myCenters()))
  panel.append(
    speech(SAY.noCamera),
    buttons(
      button('Selbst anmalen', () => open(paint), { kind: 'main', iconName: 'brush' }),
      button('Noch einmal', () => open(scan), { iconName: 'again' }),
    ),
  )
}

/* Painting */

function paint({ cube, panel, open, quiet }: PartApp, scanned?: State): Leave {
  let color: Color = 'w'
  // The sticker that the keyboard paints, once an arrow key was pressed
  let marked: number | null = null
  let text = scanned ? SAY.checkScan : SAY.paint
  cube.setState(scanned ?? blankCube(myCenters()))
  cube.accepts = null
  cube.onTap = (index) => {
    if (index % 9 !== 4) {
      paintSticker(index)
    }
  }
  document.addEventListener('keydown', onKey)

  function paintSticker(index: number) {
    cube.setState(cube.state.map((c, i) => (i === index ? color : c)))
    render()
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
      paintSticker(marked)
    }
  }

  async function moveMark({ sticker, turn }: NonNullable<ReturnType<typeof followArrow>>) {
    if (cube.isBusy) {
      return
    }
    if (marked === null) {
      marked = F * 9
      showMark()
      return
    }
    marked = sticker
    if (turn) {
      await turnWhole(turn, 260)
    } else {
      showMark()
    }
  }

  function showMark() {
    cube.point({ stickers: marked === null ? [] : [marked] })
  }

  /** Hides the mark meanwhile, because it stays in front while the stickers move on. */
  async function turnWhole(move: Move, duration?: number) {
    cube.point()
    if (await cube.play([move], duration)) {
      showMark()
    }
  }

  function check() {
    const problem = findProblem(cube.state)
    if (problem) {
      text = problemText(problem)
      // So that the same problem is read out again
      quiet()
      render()
      refuse()
    } else {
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
          button('Kamera', () => open(scan), { iconName: 'camera' }),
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
