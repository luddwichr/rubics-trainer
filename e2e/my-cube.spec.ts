import type { Locator, Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { B, D, F, L, R, SOLVED, U, apply, parse } from '../dist/js/cube.js'
// @ts-expect-error The app is plain JavaScript without types.
import { CLIPS } from '../dist/js/clips.js'
import { BESIDE, RIGHT, expect, listRecordings, swipe, test, turnUntil } from './fixtures'

const MIXED: (keyof typeof STICKER)[] = apply(SOLVED, parse("R U F' L D' B R' U' F L' D B'"))
const SIDES: number[] = [F, R, B, L, U, D] // the order in which the app asks for the sides
const STICKER = { y: '#e6cd32', w: '#e1e1dc', g: '#23965a', o: '#f07828', b: '#1e55af', r: '#b4232d' }

/** The sides of the mixed cube, as the user shows them */
const SHOWN = SIDES.map((face) => MIXED.slice(face * 9, face * 9 + 9))

/**
 * Replaces the camera by one that looks at a side of the mixed cube.
 * window.showSide(n) shows the next one.
 */
async function fakeCamera(page: Page, sides = SHOWN) {
  const shownColors = sides.map((side) => side.map((c) => STICKER[c]))
  await page.addInitScript((colors) => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const context = canvas.getContext('2d')!
    let side = 0
    const draw = () => {
      context.fillStyle = '#554a40'
      context.fillRect(0, 0, 640, 480)
      colors[side]!.forEach((color, i) => {
        context.fillStyle = color
        context.fillRect(320 - 172 + (i % 3) * 115 + 6, 240 - 172 + Math.floor(i / 3) * 115 + 6, 103, 103)
      })
    }
    setInterval(draw, 30)
    draw()
    Object.assign(window, { showSide: (n: number) => (side = n) })
    let track: MediaStreamTrack
    Object.assign(window, {
      cameraIsOn: () => track.readyState === 'live',
      endCamera: () => {
        track.stop()
        track.dispatchEvent(new Event('ended')) // The browser only sends it when it ends the camera itself.
      },
    })
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(30)
      track = stream.getVideoTracks()[0]!
      return stream
    }
  }, shownColors)
}

const cameraIsOn = (page: Page) => page.evaluate(() => (window as unknown as { cameraIsOn(): boolean }).cameraIsOn())
const endCamera = (page: Page) => page.evaluate(() => (window as unknown as { endCamera(): void }).endCamera())

/** Shows every side to the camera, and accepts what the app has read. */
async function showCube(page: Page, sides = SHOWN) {
  await fakeCamera(page, sides)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  for (const [i, side] of sides.entries()) {
    await page.evaluate((n) => (window as unknown as { showSide(n: number): void }).showSide(n), i)
    // Wait until the dots in the grid show this side
    await expect
      .poll(() => page.locator('.grid i').evaluateAll((cells) => cells.map((cell) => cell.className)))
      .toEqual(side)
    await page.getByRole('button', { name: 'Foto' }).click()
  }
  await expect(page.getByText('Sieht dein Würfel genauso aus?')).toBeVisible()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
}

/** The file with the recording of the text that starts like this */
const recordingOf = (start: string) => Object.entries<string>(CLIPS).find(([text]) => text.startsWith(start))![1]

/** Every single sticker counts, and the page shows them only as a drawing. */
const savedCube = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('wuerfelmaus')!).mine.state)

test('reads a real cube with the camera and solves it together', async ({ page }) => {
  await showCube(page)
  expect(await savedCube(page)).toEqual(MIXED)

  await page.reload()
  await expect(page.getByText('Dann machen wir weiter.')).toBeVisible()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await turnUntil(page, /Juhu! Dein Würfel ist fertig/)
})

test('corrects a side that was tilted in front of the camera', async ({ page }) => {
  const yellow = SHOWN[4]!
  const tilted = [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => yellow[i]!)
  await showCube(page, SHOWN.with(4, tilted))
  expect(await savedCube(page)).toEqual(MIXED)
})

test('turns the camera off when the user leaves', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(page.getByRole('button', { name: 'Foto' })).toBeVisible()
  expect(await cameraIsOn(page)).toBe(true)
  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect.poll(() => cameraIsOn(page)).toBe(false)
})

/** Takes a photo of the first side. */
async function takeFirstPhoto(page: Page) {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  await page.getByRole('button', { name: 'Foto' }).click()
  await expect(photosDone(page)).toHaveCount(1)
}

const photosDone = (page: Page) => page.getByRole('button', { name: /^Seite .*, fertig$/ })

const waitForPicture = (page: Page) =>
  expect
    .poll(() =>
      page
        .locator('video')
        .evaluate(
          (video: HTMLVideoElement) => (video.srcObject as MediaStream).active && !video.paused && video.videoWidth,
        ),
    )
    .toBeTruthy()

/** The user leaves the app without closing it, or comes back. */
const setHidden = (page: Page, isHidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }, isHidden)

test('starts a camera that has stopped again and keeps the photos', async ({ page }) => {
  await takeFirstPhoto(page)
  await endCamera(page)
  await expect.poll(() => cameraIsOn(page)).toBe(true)
  await waitForPicture(page)
  await page.getByRole('button', { name: 'Foto' }).click()
  await expect(photosDone(page)).toHaveCount(2)
})

test('takes no photo without a camera, and starts the camera when the user comes back', async ({ page }) => {
  await takeFirstPhoto(page)
  await setHidden(page, true)
  await endCamera(page)
  await page.getByRole('button', { name: 'Foto' }).click()
  await expect(photosDone(page)).toHaveCount(1)
  expect(await cameraIsOn(page)).toBe(false)
  await setHidden(page, false)
  await expect.poll(() => cameraIsOn(page)).toBe(true)
})

test('goes on with a paused camera picture when the user comes back', async ({ page }) => {
  await takeFirstPhoto(page)
  const isPaused = () => page.locator('video').evaluate((video: HTMLVideoElement) => video.paused)
  await setHidden(page, true)
  await page.locator('video').evaluate((video: HTMLVideoElement) => video.pause())
  expect(await isPaused()).toBe(true)
  await setHidden(page, false)
  await expect.poll(isPaused).toBe(false)
})

test('offers to paint the cube when a camera that has stopped does not start again', async ({ page }) => {
  await takeFirstPhoto(page)
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('The camera is gone'))
  })
  await endCamera(page)
  await expect(page.getByText('Ich kann durch deine Kamera nichts sehen.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Selbst anmalen' })).toBeVisible()
})

/** Something gets in the way the next time the camera picture starts. */
const disturbNextStart = (page: Page, how: 'pause' | 'end') =>
  page.evaluate((disturbance) => {
    const original = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      HTMLMediaElement.prototype.play = original
      const started = original.call(this)
      if (disturbance === 'pause') {
        this.pause()
      } else {
        ;(window as unknown as { endCamera(): void }).endCamera()
      }
      return started
    }
  }, how)

for (const how of ['pause', 'end'] as const) {
  test(`keeps the photos when the camera is disturbed while it starts again (${how})`, async ({ page }) => {
    await takeFirstPhoto(page)
    await disturbNextStart(page, how)
    await endCamera(page)
    await waitForPicture(page)
    await page.getByRole('button', { name: 'Foto' }).click()
    await expect(photosDone(page)).toHaveCount(2)
  })
}

test('shows the first side also when the very first start is disturbed', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await disturbNextStart(page, 'pause')
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(page.getByRole('button', { name: 'Foto' })).toBeVisible()
})

test('gives up on a camera that stops after every start', async ({ page }) => {
  await takeFirstPhoto(page)
  await page.evaluate(() => {
    const original = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const started = original.call(this)
      ;(window as unknown as { endCamera(): void }).endCamera()
      return started
    }
  })
  await endCamera(page)
  await expect(page.getByText('Ich kann durch deine Kamera nichts sehen.')).toBeVisible()
})

test('gives up on a camera that never shows a picture', async ({ page }) => {
  await page.clock.install()
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.evaluate(() => {
    HTMLMediaElement.prototype.play = () => new Promise(() => {})
  })
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect.poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => !!video.srcObject)).toBe(true)
  await page.clock.fastForward(5000)
  await expect(page.getByText('Ich kann durch deine Kamera nichts sehen.')).toBeVisible()
})

test('keeps the photos when the camera is refused while the app is hidden', async ({ page }) => {
  await takeFirstPhoto(page)
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia
    navigator.mediaDevices.getUserMedia = async () => {
      navigator.mediaDevices.getUserMedia = original
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      throw new Error('The app is hidden')
    }
  })
  await endCamera(page)
  await setHidden(page, false)
  await waitForPicture(page)
  await expect(photosDone(page)).toHaveCount(1)
})

test('takes no photo while the system mutes the camera', async ({ page }) => {
  await takeFirstPhoto(page)
  await page.locator('video').evaluate((video: HTMLVideoElement) => {
    const [track] = (video.srcObject as MediaStream).getVideoTracks()
    Object.defineProperty(track, 'muted', { get: () => true })
  })
  await page.getByRole('button', { name: 'Foto' }).click()
  await expect(photosDone(page)).toHaveCount(1)
})

test('the camera stays off when the user left while it was starting', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      await new Promise<void>((resolve) => Object.assign(window, { allowCamera: resolve }))
      return original(wanted)
    }
  })
  await page.getByRole('button', { name: 'Kamera' }).click()
  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect(page.getByRole('link', { name: /^Lernen/ })).toBeVisible()
  await page.evaluate(() => (window as unknown as { allowCamera(): void }).allowCamera())
  expect(await cameraIsOn(page)).toBe(false)
})

test('the camera stays off when the user comes back to another view', async ({ page }) => {
  await takeFirstPhoto(page)
  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect.poll(() => cameraIsOn(page)).toBe(false)
  await setHidden(page, true)
  await setHidden(page, false)
  expect(await cameraIsOn(page)).toBe(false)
})

test('raven and butterfly are hidden behind the camera picture', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  const raven = page.getByRole('button', { name: 'Rabe' })
  const butterfly = page.locator('.butterfly')
  await expect(raven).toBeVisible()
  await expect(butterfly).toBeVisible()
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(raven).toBeHidden()
  await expect(butterfly).toBeHidden()
})

test('the raven falls silent when the camera starts', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Rabe' }).click()
  await expect(page.locator('.raven-says')).not.toBeEmpty()
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(page.locator('.raven-says')).toBeEmpty()
})

test('without a camera the cube can be painted', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no camera'))
  })
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(page.getByText('Ich kann durch deine Kamera nichts sehen.')).toBeVisible()
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  const red = page.getByRole('button', { name: 'Rot' })
  await red.click()
  await expect(red).toHaveText('1')
  await swipe(page, [1, 1, 1.5], [1, 1, 1.5])
  await expect(red).toHaveText('2')
})

test('the cube can be painted with the keyboard alone', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).press('Enter')
  await expect(page.getByText('Mit der Tastatur:')).toBeVisible()
  const colors = page.getByRole('group', { name: 'Farben' })
  // Around the middle of a side, which is painted already
  const around = ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp']
  await page.keyboard.press('ArrowRight')
  for (const key of ['3', ...around.flatMap((arrow) => [arrow, '3'])]) {
    await page.keyboard.press(key)
  }
  await expect(colors.getByRole('button', { name: 'Grün, 9' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  // Keys do not count while the cube is still turning.
  await expect(async () => {
    await page.keyboard.press('6')
    await expect(colors.getByRole('button', { name: 'Rot, 2' })).toBeVisible({ timeout: 300 })
  }).toPass()
  await expect(colors.getByRole('button', { name: 'Grün, 9' })).toBeVisible()
})

test('a long swipe does not turn the cube upside down while painting', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  for (const key of ['ArrowRight', 'ArrowRight', '6']) {
    await page.keyboard.press(key)
  }
  await expect(page.getByRole('button', { name: 'Rot, 2' })).toBeVisible()
  await swipe(page, BESIDE.high, BESIDE.low)
  // The mark is still on the same square, so green replaces red.
  await page.keyboard.press('3')
  await expect(page.getByRole('button', { name: 'Grün, 2' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Rot, 1' })).toBeVisible()
})

test('explains what is wrong with a painted cube', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByText('Ein paar Felder sind noch grau.')).toBeVisible()
})

test('"Fertig" shakes and the phone vibrates when the painted cube is wrong', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    navigator.vibrate = () => {
      document.documentElement.setAttribute('data-vibrated', 'yes')
      return true
    }
  })
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  const done = page.getByRole('button', { name: 'Fertig' })
  await expect(done).toHaveCSS('animation-name', 'none')
  await done.click()
  await expect(done).toHaveCSS('animation-name', 'shake')
  await expect(page.locator('html')).toHaveAttribute('data-vibrated', 'yes')
})

test('reads out again what is wrong when the user taps "Fertig" again', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  const recordings = listRecordings(page)
  const timesRead = () =>
    recordings.filter((url) => url.endsWith(recordingOf('Ein paar Felder sind noch grau.'))).length
  const done = page.getByRole('button', { name: 'Fertig' })
  await done.click()
  await expect.poll(timesRead).toBe(1)
  await done.click()
  await expect.poll(timesRead).toBe(2)
})

test('the photos and the colors are big enough to tap on small phones', async ({ page }) => {
  await fakeCamera(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  const expectBigEnough = async (buttons: Locator) => {
    await expect(buttons).toHaveCount(6)
    for (const button of await buttons.all()) {
      const { x, width, height } = (await button.boundingBox())!
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
      expect(x + width).toBeLessThanOrEqual(320)
    }
  }
  await expectBigEnough(page.getByRole('list', { name: 'Deine Fotos' }).getByRole('button'))
  await page.getByRole('button', { name: 'Anmalen' }).click()
  await expectBigEnough(page.getByRole('group', { name: 'Farben' }).getByRole('button'))
})

test('a cube that is already solved is not kept as unfinished', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  // A solved cube that an older visit has kept
  await page.evaluate((state) => localStorage.setItem('wuerfelmaus', JSON.stringify({ mine: { state } })), SOLVED)
  await page.reload()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('Juhu! Dein Würfel ist fertig')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Zeige mir deinen Würfel!')).toBeVisible()
})

test('painting starts at the top of the panel on small phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/mein-wuerfel')
  const panel = page.locator('.panel')
  await panel.evaluate((node) => node.scrollTo(0, node.scrollHeight))
  await expect.poll(() => panel.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  await expect(page.getByRole('group', { name: 'Farben' })).toBeVisible()
  expect(await panel.evaluate((node) => node.scrollTop)).toBe(0)
})

test('a wrong turn of the real cube swings back', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  const oneTurnLeft = apply(SOLVED, "U'")
  await page.evaluate((state) => localStorage.setItem('wuerfelmaus', JSON.stringify({ mine: { state } })), oneTurnLeft)
  await page.reload()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
  await swipe(page, RIGHT.low, RIGHT.high)
  const slipped = page.getByText('Schaue auf den Pfeil.')
  await expect(slipped).toBeVisible()
  // The button does not count while the cube is still swinging back.
  await expect(async () => {
    await page.getByRole('button', { name: 'Dreh!' }).click()
    await expect(slipped).toBeHidden({ timeout: 300 })
  }).toPass()
  await expect(page.getByText('Juhu! Dein Würfel ist fertig')).toBeVisible()
})

test('goes on with a new plan when the kept one has a step without a text', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  const mine = {
    state: apply(SOLVED, "U'"),
    guide: {
      goal: 8,
      stage: 7,
      steps: [{ text: 'renamed', moves: ['U'], piece: [] }],
      stepIndex: 0,
      moveIndex: 0,
      wayBack: [],
    },
  }
  await page.evaluate((kept) => localStorage.setItem('wuerfelmaus', JSON.stringify({ mine: kept })), mine)
  await page.reload()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('Drehe oben, bis alle vier Kanten zu ihren Seiten passen.')).toBeVisible()
})

test('the keyboard focus stays on the color that the user picks', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Fertig' })).toBeFocused()
  const red = page.getByRole('button', { name: /^Rot/i })
  await red.press('Enter')
  await expect(red).toHaveAttribute('aria-pressed', 'true')
  await expect(red).toBeFocused()
})

test('the keyboard focus stays on the color while keys paint', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  await page.getByRole('button', { name: 'Grün, 1' }).press('Enter')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('3')
  await expect(page.getByRole('button', { name: 'Grün, 2' })).toBeFocused()
})

test('the keyboard focus goes to "Foto" once the camera is on', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Foto' })).toBeFocused()
})

test('the keyboard focus goes to "Selbst anmalen" when there is no camera', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no camera'))
  })
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Noch einmal' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Selbst anmalen' })).toBeFocused()
})
