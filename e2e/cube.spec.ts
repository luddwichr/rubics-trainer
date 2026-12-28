import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'

test('tells the user when the browser cannot draw the cube', async ({ page, app }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await app.open()
  await expect(app.title).toHaveText('Die Würfelmaus')
  await expect(app.panel).toContainText('Dein Gerät kann den Würfel leider nicht zeichnen.')
  await expect(app.loading).toBeHidden()
})

test('views without turns show the cube on a tablet, but not on a phone', async ({ page, app, cube }) => {
  for (const [address, title] of [
    ['#/lernen', 'Lernen'],
    ['#/einstellungen', 'Einstellungen'],
    ['#/ueber', 'Über die App'],
  ] as const) {
    await page.setViewportSize({ width: 768, height: 1024 })
    await app.open(address)
    await expect(app.title).toHaveText(title)
    await expect.soft(cube.picture, title).toBeVisible()
    await page.setViewportSize({ width: 412, height: 780 })
    await expect.soft(cube.picture, title).toBeHidden()
  }
})

test('a hidden cube takes no work, and turns again once there is room for it', async ({ page, app, cube }) => {
  const countFrames = await cube.watchFrames()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 412, height: 780 })
  await app.open('#/lernen')
  await expect(app.title).toHaveText('Lernen')
  await expect.poll(countFrames).toBe(0)
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect.poll(countFrames).toBeGreaterThan(5)
})

test('the cube on the start page glides back after a drag instead of jumping', async ({ page, app, cube }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await app.open()
  await expect(cube.picture).toBeVisible()
  const pictureAfter = await cube.stopTime()
  await cube.swipeAndHold(SPOTS.center, SPOTS.farRight)
  const held = await pictureAfter(16)
  await page.mouse.up()
  expect(await pictureAfter(16)).toBe(held)
  const onTheWay = await pictureAfter(160)
  expect(onTheWay).not.toBe(held)
  expect(await pictureAfter(160)).not.toBe(onTheWay)
})

test('the cube comes back after the system took its graphics memory away', async ({ app, cube }) => {
  await app.open('#/spielen')
  const before = await cube.screenshot()
  const giveBack = await cube.loseGraphics()
  await expect.poll(() => cube.screenshot()).not.toBe(before)
  await giveBack()
  await expect.poll(() => cube.screenshot()).toBe(before)
})
