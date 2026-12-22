import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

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

test('links to the source code on GitHub, in a new tab', async ({ page }) => {
  await page.goto('./#/einstellungen')
  const link = page.getByRole('link', { name: 'Quelltext auf GitHub' })
  await expect(link).toHaveAttribute('href', 'https://github.com/luddwichr/rubics-trainer')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener')
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})
