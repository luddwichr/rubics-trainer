import type { Page } from '@playwright/test'
import { MIXED } from '../../test-data/cubes'
import { B, D, F, L, R, U } from '../../src/app/cube'
import type { Color } from '../../src/app/cube'

export const STICKER: Record<Color, string> = {
  y: '#e6cd32',
  w: '#e1e1dc',
  g: '#23965a',
  o: '#f07828',
  b: '#1e55af',
  r: '#b4232d',
}

/** The sides of a cube in the order in which the app asks for them */
export const sidesOf = (state: readonly Color[]) =>
  [F, R, B, L, U, D].map((side) => state.slice(side * 9, side * 9 + 9))
export const SHOWN = sidesOf(MIXED)

interface CameraWindow {
  camera: { side: number; starts: number; track: MediaStreamTrack; allow(): void }
}

/** Replaces the camera of the device by one that looks at a mixed cube. */
export class FakeCamera {
  readonly page: Page

  constructor(page: Page) {
    this.page = page
  }

  /** Call it before the first page opens. */
  async install(sides = SHOWN) {
    await this.page.addInitScript(
      (colors) => {
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 480
        const context = canvas.getContext('2d')!
        const { camera } = Object.assign(window as unknown as CameraWindow, { camera: { side: 0, starts: 0 } })
        const draw = () => {
          context.fillStyle = '#554a40'
          context.fillRect(0, 0, 640, 480)
          colors[camera.side]!.forEach((color, i) => {
            context.fillStyle = color
            context.fillRect(320 - 172 + (i % 3) * 115 + 6, 240 - 172 + Math.floor(i / 3) * 115 + 6, 103, 103)
          })
        }
        setInterval(draw, 30)
        draw()
        navigator.mediaDevices.getUserMedia = async () => {
          const stream = canvas.captureStream(30)
          Object.assign(camera, { starts: camera.starts + 1, track: stream.getVideoTracks()[0] })
          return stream
        }
      },
      sides.map((side) => side.map((color) => STICKER[color])),
    )
  }

  /** The device has no camera, or the user does not allow it. */
  async refuse() {
    const refuse = () => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no camera'))
    }
    await this.page.addInitScript(refuse)
    await this.page.evaluate(refuse)
  }

  showSide = (side: number) =>
    this.page.evaluate((n) => {
      ;(window as unknown as CameraWindow).camera.side = n
    }, side)

  isOn = () => this.page.evaluate(() => (window as unknown as CameraWindow).camera.track.readyState === 'live')

  /** How often the app has asked for the camera */
  countStarts = () => this.page.evaluate(() => (window as unknown as CameraWindow).camera.starts)

  /** The system takes the camera away. */
  end = () =>
    this.page.evaluate(() => {
      const { track } = (window as unknown as CameraWindow).camera
      track.stop()
      track.dispatchEvent(new Event('ended')) // The browser only sends it when it ends the camera itself.
    })

  setMuted = (isMuted: boolean) =>
    this.page.evaluate(
      (value) =>
        Object.defineProperty((window as unknown as CameraWindow).camera.track, 'muted', { value, configurable: true }),
      isMuted,
    )

  /** The user leaves the app without closing it, or comes back. */
  setAppHidden = (isHidden: boolean) =>
    this.page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
      document.dispatchEvent(new Event('visibilitychange'))
    }, isHidden)

  /** The next start fails, because the app gets hidden meanwhile. */
  refuseWhileHidden = () =>
    this.page.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia
      navigator.mediaDevices.getUserMedia = async () => {
        navigator.mediaDevices.getUserMedia = original
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
        throw new Error('The app is hidden')
      }
    })

  /** The next start waits for the user to allow the camera. Returns how to allow it. */
  async holdNextStart() {
    await this.page.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia
      navigator.mediaDevices.getUserMedia = async (wanted) => {
        await new Promise<void>((resolve) => {
          ;(window as unknown as CameraWindow).camera.allow = resolve
        })
        return original(wanted)
      }
    })
    return () => this.page.evaluate(() => (window as unknown as CameraWindow).camera.allow())
  }

  /** Something gets in the way when the camera picture starts, only the next time or every time. */
  disturb = (how: 'pause' | 'end', when: 'once' | 'always' = 'once') =>
    this.page.evaluate(
      ([disturbance, times]) => {
        const original = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
          if (times === 'once') {
            HTMLMediaElement.prototype.play = original
          }
          const started = original.call(this)
          if (disturbance === 'pause') {
            this.pause()
          } else {
            const { track } = (window as unknown as CameraWindow).camera
            track.stop()
            track.dispatchEvent(new Event('ended'))
          }
          return started
        }
      },
      [how, when] as const,
    )

  /** The camera is allowed, but its picture never starts. */
  neverShowPicture = () =>
    this.page.evaluate(() => {
      HTMLMediaElement.prototype.play = () => new Promise(() => {})
    })
}
