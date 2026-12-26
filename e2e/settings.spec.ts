import type { Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { CLIPS } from '../dist/js/clips.js'
// @ts-expect-error The app is plain JavaScript without types.
import { SAY } from '../dist/js/texts.js'
import { expect, listRecordings, test } from './fixtures'

const answer = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Soll Pippa automatisch vorlesen?' }).getByRole('radio', { name })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function winStars(page: Page, stars: number[]) {
  await page.goto('./')
  await page.evaluate((won) => localStorage.setItem('wuerfelmaus', JSON.stringify({ stars: won })), stars)
}

test('deletes the stars after asking', async ({ page }) => {
  await winStars(page, [0])
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await expect(page.getByText('Du hast 1 von 9 Sternen.')).toBeVisible()

  await button(page, 'Sterne löschen').click()
  await expect(page.getByText('Willst du wirklich alle Sterne löschen?')).toBeVisible()
  await expect(button(page, 'Nein, behalten')).toBeFocused()
  await button(page, 'Ja, löschen').click()
  await expect(page.getByText('Du hast 0 von 9 Sternen.')).toBeFocused()
  await expect(button(page, 'Sterne löschen')).toBeDisabled()

  await page.goto('./#/lernen')
  await expect(page.getByRole('img', { name: 'noch offen' })).toHaveCount(9)
})

test('deletes the smiles of the stars, too', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('wuerfelmaus', JSON.stringify({ stars: [1], smiles: [1] })))
  await page.goto('./#/einstellungen')
  await button(page, 'Sterne löschen').click()
  await button(page, 'Ja, löschen').click()
  await page.goto('./#/lernen')
  await expect(page.getByRole('img', { name: 'noch offen' })).toHaveCount(9)
})

test('keeps the unfinished cube when the stars are deleted', async ({ page }) => {
  await winStars(page, [0])
  await page.goto('./#/spielen')
  await page.keyboard.press('r')
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await page.getByRole('link', { name: 'Zurück' }).click()
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await button(page, 'Sterne löschen').click()
  await button(page, 'Ja, löschen').click()
  await expect(page.getByText('Du hast 0 von 9 Sternen.')).toBeVisible()
  await page.goto('./#/spielen')
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
})

test('"Nein, behalten" keeps the stars', async ({ page }) => {
  await winStars(page, [0, 1, 2])
  await page.goto('./#/einstellungen')
  await button(page, 'Sterne löschen').click()
  await button(page, 'Nein, behalten').click()
  await expect(page.getByText('Du hast 3 von 9 Sternen.')).toBeVisible()
  await expect(button(page, 'Sterne löschen')).toBeFocused()
  await page.goto('./#/lernen')
  await expect(page.getByRole('img', { name: 'geschafft' })).toHaveCount(3)
})

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1180, 820],
] as const) {
  test(`at ${width}x${height} a double tap on "Sterne löschen" deletes nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await winStars(page, [0, 1, 2])
    await page.goto('./#/einstellungen')
    const remove = button(page, 'Sterne löschen')
    const size = (await remove.boundingBox())!
    for (const [x, y] of [
      [0.1, 0.1],
      [0.9, 0.1],
      [0.1, 0.9],
      [0.9, 0.9],
    ] as const) {
      await remove.dblclick({ position: { x: size.width * x, y: size.height * y } })
      await page.goto('./')
      await page.goto('./#/einstellungen')
      await expect(page.getByText('Du hast 3 von 9 Sternen.')).toBeVisible()
    }
  })
}

test('reads by itself until this is turned off, also after a reload', async ({ page }) => {
  await page.goto('./#/einstellungen')
  await expect(answer(page, 'Ja')).toBeChecked()
  await answer(page, 'Nein').check()
  await page.reload()
  await expect(answer(page, 'Nein')).toBeChecked()

  const recordings = listRecordings(page)
  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
  await page.getByRole('link', { name: 'Lernen' }).click()
  await expect(page.getByText(SAY.journeyStart)).toBeVisible()
  // The button still reads.
  // Its recording is the only one, so the text of the view before was not read.
  await page.getByRole('button', { name: 'Vorlesen' }).click()
  await expect.poll(() => recordings.at(-1)).toContain(CLIPS[SAY.journeyStart])
  expect(recordings).toHaveLength(1)
})

test('turns the reading off for this visit when the browser stores nothing', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('refused')
    }
  })
  await page.goto('./#/einstellungen')
  await answer(page, 'Nein').check()
  await page.getByRole('link', { name: 'Zurück' }).click()
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await expect(answer(page, 'Nein')).toBeChecked()
})

test('reads by itself again after this is turned back on', async ({ page }) => {
  await page.goto('./#/einstellungen')
  await answer(page, 'Nein').check()
  await answer(page, 'Ja').check()
  const recordings = listRecordings(page)
  await page.goto('./#/lernen')
  await expect.poll(() => recordings.at(-1)).toContain(CLIPS[SAY.journeyStart])
})
