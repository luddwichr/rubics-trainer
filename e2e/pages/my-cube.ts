import { expect } from '@playwright/test'
import type { ElementHandle } from '@playwright/test'
import { COLORS, F, apply, center, followArrow, solvedCube } from '../../src/app/cube'
import type { Color, State } from '../../src/app/cube'
import { COLOR_NAMES } from '../../src/app/texts'
import { SHOWN, STICKER } from '../support/fake-camera'
import type { FakeCamera } from '../support/fake-camera'
import { Turns } from './turns'

/** The color of the cube that comes closest to one like "rgb(255, 204, 5)", or null for a transparent one */
function nearestColor(css: string) {
  const [red = 0, green = 0, blue = 0, alpha = 1] = css.match(/[\d.]+/g)!.map(Number)
  if (!alpha) {
    return null
  }
  const distance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = hex.match(/\w\w/g)!.map((part) => parseInt(part, 16))
    return Math.hypot(red - r, green - g, blue - b)
  }
  const colors = Object.entries(STICKER) as [Color, string][]
  return colors.reduce((best, next) => (distance(next[1]) < distance(best[1]) ? next : best))[0]
}

/** "Mein Würfel": show a real cube to the camera or paint it, then solve it together. */
export class MyCube extends Turns {
  readonly useCamera = this.button('Kamera')
  readonly paint = this.button('Selbst anmalen')
  readonly settingsLink = this.page.getByRole('link', { name: 'Einstellungen' })
  readonly done = this.button('Fertig')
  readonly goOn = this.button('Weiter')

  /** The live picture of the camera */
  readonly video = this.page.locator('video')
  readonly photo = this.button('Foto')
  readonly photos = this.page.getByRole('list', { name: 'Deine Fotos' }).getByRole('button')
  readonly finishedPhotos = this.photos.and(this.page.getByRole('button', { name: /^Seite .*, fertig$/ }))
  readonly noCameraText = this.page.getByText('Ich kann durch deine Kamera nichts sehen.')

  readonly colors = this.page.getByRole('group', { name: 'Farben' }).getByRole('button')
  readonly fromBeforeText = this.page.getByText('Hier ist dein Würfel von vorhin.')
  readonly startText = this.page.getByText('Zeige mir deinen Würfel!')
  readonly solvedText = this.page.getByText('Juhu! Dein Würfel ist fertig')

  /** The button of a color, by the start of its name. The count of its squares is a part of the name: "Rot, 2" */
  color(name: string) {
    return this.page.getByRole('button', { name: new RegExp(`^${name},`) })
  }

  async openStart() {
    await this.open('#/mein-wuerfel')
  }

  async openPainting() {
    await this.openStart()
    await this.paint.click()
  }

  /** Paints the front side like the one of this cube, with the keyboard. The middle has its color already. */
  async paintFront(state: State) {
    const front = state.slice(F * 9, F * 9 + 9)
    // The first key only shows the mark, on the top left square. The others lead around the middle.
    const way = [
      ['ArrowRight', 0],
      ['ArrowRight', 1],
      ['ArrowRight', 2],
      ['ArrowDown', 5],
      ['ArrowDown', 8],
      ['ArrowLeft', 7],
      ['ArrowLeft', 6],
      ['ArrowUp', 3],
    ] as const
    for (const [arrow, square] of way) {
      await this.page.keyboard.press(arrow)
      await this.page.keyboard.press(String('ywgobr'.indexOf(front[square]!) + 1))
    }
  }

  /** Paints every side of a solved cube with these middles, with the keyboard. */
  async paintSolved(centers: readonly Color[]) {
    const around = new Map([
      [0, 'ArrowRight'],
      [1, 'ArrowRight'],
      [2, 'ArrowDown'],
      [5, 'ArrowDown'],
      [8, 'ArrowLeft'],
      [7, 'ArrowLeft'],
      [6, 'ArrowUp'],
      [3, 'ArrowUp'],
    ])
    let state: State = solvedCube(centers)
    let sticker = F * 9
    const press = async (arrow: string) => {
      const next = followArrow(sticker, arrow)!
      await this.page.keyboard.press(arrow)
      sticker = next.sticker
      state = next.turn ? apply(state, [next.turn]) : state
      return next.turn !== null
    }
    const pressUntilTurned = async (arrow: string) => {
      let isTurned = false
      while (!isTurned) {
        isTurned = await press(arrow)
      }
    }
    // The first key only shows the mark.
    await this.page.keyboard.press('ArrowRight')
    for (const wayOn of ['ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowLeft', 'ArrowLeft', null]) {
      const color = center(state, F) as Color
      const key = String(COLORS.indexOf(color) + 1)
      const button = this.color(COLOR_NAMES[color])
      // Keys do not count while the cube is still turning.
      await expect(async () => {
        await this.page.keyboard.press(key)
        await expect(button).toHaveText('2', { timeout: 300 })
      }).toPass()
      for (let i = 0; i < 7; i++) {
        await press(around.get(sticker - F * 9)!)
        await this.page.keyboard.press(key)
      }
      await expect(button).toHaveText('9')
      if (wayOn) {
        await pressUntilTurned(wayOn)
      }
    }
  }

  /** The colors that the dots in the grid show for the side in front of the camera */
  async seenColors() {
    const dots = await this.page
      .getByTestId('camera-sticker')
      .evaluateAll((stickers) => stickers.map((sticker) => getComputedStyle(sticker, '::after').backgroundColor))
    return dots.map(nearestColor)
  }

  /** Takes a photo of every side, and accepts what the app has read. */
  async photographCube(camera: FakeCamera, sides: Color[][] = SHOWN) {
    await camera.install(sides)
    await this.openStart()
    await this.useCamera.click()
    await this.photographSides(camera, sides, [0, 1, 2, 3, 4, 5])
    await expect(this.page.getByText('Sieht dein Würfel genauso aus?')).toBeVisible()
    await this.done.click()
  }

  /** Takes photos of some of the sides, one after the other. */
  async photographSides(camera: FakeCamera, sides: Color[][], indexes: readonly number[]) {
    for (const i of indexes) {
      await camera.showSide(i)
      await expect.poll(() => this.seenColors()).toEqual(sides[i])
      await this.photo.click()
    }
  }

  /** Paints the square at the top left of the front. The first arrow key only shows the mark there. */
  async paintFirstSquare(color: Color) {
    await this.page.keyboard.press('ArrowRight')
    await this.page.keyboard.press(String(COLORS.indexOf(color) + 1))
  }

  async takeFirstPhoto(camera: FakeCamera) {
    await camera.install()
    await this.openStart()
    await this.useCamera.click()
    await this.photo.click()
    await expect(this.finishedPhotos).toHaveCount(1)
  }

  async waitForPicture() {
    await expect
      .poll(() =>
        this.video.evaluate(
          (video: HTMLVideoElement) => (video.srcObject as MediaStream).active && !video.paused && video.videoWidth,
        ),
      )
      .toBeTruthy()
  }

  pausePicture = () => this.video.evaluate((video: HTMLVideoElement) => video.pause())
  isPicturePaused = () => this.video.evaluate((video: HTMLVideoElement) => video.paused)
  hasCamera = () => this.video.evaluate((video: HTMLVideoElement) => Boolean(video.srcObject))

  /** What the phone feels. Call it before the first page opens. */
  async watchVibration() {
    await this.page.addInitScript(() => {
      Object.assign(window, { vibrations: 0 })
      navigator.vibrate = () => {
        ;(window as unknown as { vibrations: number }).vibrations++
        return true
      }
    })
    return () => this.page.evaluate(() => (window as unknown as { vibrations: number }).vibrations)
  }

  /** Turns the cube upside down and taps "Fertig" twice before the first frame of the turn. */
  async tapDoneDuringTurn() {
    const done = await this.done.elementHandle()
    await this.button('Umdrehen').evaluate(
      (flip: HTMLElement, button) => {
        flip.click()
        button!.click()
        button!.click()
      },
      done as ElementHandle<HTMLElement> | null,
    )
  }

  /** Taps "Fertig" and returns the buttons that move right after it. The shaking is over too soon to look later. */
  tapDoneAndSeeMovement = () =>
    this.done.evaluate(async (done: HTMLElement) => {
      done.click()
      await new Promise(requestAnimationFrame)
      return [...document.querySelectorAll('button')]
        .filter((button) => button.getAnimations().some((one) => !(one instanceof CSSTransition)))
        .map((button) => button.textContent)
    })
}
