import { View } from './view'

/** A place on the picture of the cube: how far from the center, as a share of the shorter side of the picture */
type Spot = readonly [x: number, y: number]

export const SPOTS = {
  // On the front, which shows up left of the center and a bit below it
  front: {
    leftColumn: { low: [-0.296, 0.2], high: [-0.319, -0.063] },
    middleColumn: { low: [-0.141, 0.285], high: [-0.156, -0.053] },
    rightColumn: { low: [0.025, 0.313], slightlyHigher: [0.025, 0.27], high: [0.027, 0.035] },
    topRow: { left: [-0.29, -0.089], right: [-0.011, -0.014] },
    middleRow: { left: [-0.307, 0.073], right: [0.026, 0.179] },
    /** Too short for a turn of the whole cube */
    short: { low: [-0.146, 0.174], high: [-0.15, 0.073] },
    topRightSticker: [0.027, -0.003],
  },
  /** On the top, in the row next to the front */
  roof: { left: [-0.237, -0.217], right: [0.042, -0.152] },
  /** Next to the cube, one above the other. Only on a phone is there room for them. */
  beside: { low: [-0.535, 0.289], upper: [-0.535, -0.127], closer: [-0.481, -0.127], high: [-0.535, -0.342] },
  /** On the middle of the picture, and at the same height a quarter turn of the whole cube to the right */
  center: [0, 0],
  right: [0.25, 0],
  /** At the upper edge of the cube. From the low spot beside it, the left one is a quarter turn to the side. */
  above: [-0.089, -0.233],
  aboveLeft: [-0.3, -0.233],
} as const

interface GlideWindow {
  pictureAfter(ms: number): string
}
interface FramesWindow {
  frames: number
  realFrame(callback: FrameRequestCallback): number
}

export class Cube extends View {
  readonly picture = this.page.getByRole('img', { name: 'Der Zauberwürfel' })

  /** The arrow buttons next to the cube, which turn the whole cube */
  readonly arrows = {
    left: this.button('Würfel nach links drehen'),
    right: this.button('Würfel nach rechts drehen'),
  }

  /** Swipes over the cube or next to it. */
  async swipe(from: Spot, to: Spot) {
    await this.swipeAndHold(from, to)
    await this.page.mouse.up()
  }

  /** Swipes, but keeps the finger on the cube. */
  async swipeAndHold(from: Spot, to: Spot) {
    const box = (await this.picture.boundingBox())!
    const page = this.page.viewportSize()!
    const size = Math.min(box.width, box.height)
    const onPage = ([right, down]: Spot) => {
      const x = box.x + box.width / 2 + right * size
      const y = box.y + box.height / 2 + down * size
      const isInPicture = x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height
      if (!isInPicture || x <= 0 || y <= 0 || x >= page.width || y >= page.height) {
        throw new Error(`The spot ${right}, ${down} is outside the picture of the cube or outside the page`)
      }
      return [x, y] as const
    }
    await this.page.mouse.move(...onPage(from))
    await this.page.mouse.down()
    await this.page.mouse.move(...onPage(to), { steps: 6 })
  }

  async tap(spot: Spot) {
    await this.swipe(spot, spot)
  }

  /** How the cube looks right now. Only the same picture has the same text. */
  async screenshot() {
    // A change needs some frames until it is drawn.
    await this.page.evaluate(async () => {
      for (let frame = 0; frame < 4; frame++) {
        await new Promise(requestAnimationFrame)
      }
    })
    return (await this.picture.screenshot()).toString('base64')
  }

  /** The system takes over the next touch, for example for a gesture of its own. */
  async interruptNextSwipe() {
    await this.picture.evaluate((picture) => {
      picture.addEventListener(
        'pointerup',
        (e) => {
          e.stopImmediatePropagation()
          picture.dispatchEvent(new PointerEvent('pointercancel', { pointerId: (e as PointerEvent).pointerId }))
        },
        { capture: true, once: true },
      )
    })
  }

  /** The system takes the graphics memory away, for example while the phone sleeps. Returns how to give it back. */
  async loseGraphics() {
    const lost = await this.picture.evaluateHandle((picture: HTMLCanvasElement) => {
      const graphics = picture.getContext('webgl2') ?? picture.getContext('webgl')
      const extension = graphics!.getExtension('WEBGL_lose_context')!
      extension.loseContext()
      return extension
    })
    return () => lost.evaluate((extension) => extension.restoreContext())
  }

  /** Makes a move like "R'" by key. */
  async press(move: string) {
    await this.page.keyboard.press(`${move.endsWith("'") ? 'Shift+' : ''}${move.charAt(0).toUpperCase()}`)
  }

  /** From now on, the test decides when the next frame comes. Returns the picture so many milliseconds later. */
  async stopTime() {
    await this.picture.evaluate((picture: HTMLCanvasElement) => {
      let now = performance.now() * 100
      let waiting: FrameRequestCallback[] = []
      window.requestAnimationFrame = (callback) => waiting.push(callback)
      const pictureAfter = (ms: number) => {
        now += ms
        const callbacks = waiting
        waiting = []
        if (!callbacks.length) {
          // The browser may already have emptied a canvas that nobody draws again.
          return 'nothing moves'
        }
        callbacks.forEach((callback) => callback(now))
        return picture.toDataURL()
      }
      Object.assign(window, { pictureAfter })
      // The last frame of the browser hands over to the frames of the test.
      return new Promise((resolve) => setTimeout(resolve, 100))
    })
    return (ms: number) => this.page.evaluate((time) => (window as unknown as GlideWindow).pictureAfter(time), ms)
  }

  /** Stops the time like stopTime. Returns how to find out whether something on the cube blinks in sight. */
  async watchBlinking() {
    const pictureAfter = await this.stopTime()
    return async () => {
      // A turn or a swing of the whole cube ends first.
      for (let i = 0; i < 6; i++) {
        await pictureAfter(1000)
      }
      const pictures = [await pictureAfter(300), await pictureAfter(300), await pictureAfter(300)]
      return new Set(pictures).size > 1
    }
  }

  /** Counts the frames that the app asks for. Call it before the first page opens. */
  async watchFrames() {
    await this.page.addInitScript(() => {
      const watched = window as unknown as FramesWindow
      const original = window.requestAnimationFrame.bind(window)
      Object.assign(watched, { frames: 0, realFrame: original })
      window.requestAnimationFrame = (callback) => {
        watched.frames++
        return original(callback)
      }
    })
    /** How many frames the app asks for while the browser draws ten */
    return () =>
      this.page.evaluate(async () => {
        const watched = window as unknown as FramesWindow
        const before = watched.frames
        for (let frame = 0; frame < 10; frame++) {
          await new Promise((resolve) => watched.realFrame(resolve))
        }
        return watched.frames - before
      })
  }
}
