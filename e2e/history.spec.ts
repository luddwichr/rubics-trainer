import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const appBack = (page: Page) => page.getByRole('link', { name: 'Zurück' })
const title = (page: Page) => page.getByRole('heading', { level: 1 })

/** Opens the first station from the start page. */
async function openStation(page: Page) {
  await page.goto('./')
  await page.getByRole('link', { name: 'Lernen' }).click()
  await page.locator('a[href="#/lernen/1"]').click()
  await expect(title(page)).toHaveText(/^1\. /)
}

test('after the back button of the app, the one of the browser leads further up', async ({ page }) => {
  await openStation(page)
  await appBack(page).click()
  await expect(title(page)).toHaveText('Lernen')
  await page.goBack()
  await expect(title(page)).toHaveText('Die Würfelmaus')
})

test('the back button on the first page of a station does not add to the history either', async ({ page }) => {
  await openStation(page)
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(title(page)).toHaveText('Lernen')
  await page.goBack()
  await expect(title(page)).toHaveText('Die Würfelmaus')
})

test('the way up is still known after a reload', async ({ page }) => {
  await openStation(page)
  await page.reload()
  await appBack(page).click()
  await expect(title(page)).toHaveText('Lernen')
  await page.goBack()
  await expect(title(page)).toHaveText('Die Würfelmaus')
})

test('a station that was opened by its address leads up without a way down again', async ({ page }) => {
  await page.goto('./#/lernen/1')
  const entries = await page.evaluate(() => history.length)
  await appBack(page).click()
  await expect(title(page)).toHaveText('Lernen')
  await appBack(page).click()
  await expect(title(page)).toHaveText('Die Würfelmaus')
  expect(await page.evaluate(() => history.length)).toBe(entries)
})

test('two quick taps on the back button do not leave the app', async ({ page }) => {
  await openStation(page)
  await appBack(page).evaluate((link: HTMLElement) => {
    link.click()
    link.click()
  })
  await expect(title(page)).toHaveText('Lernen')
})

test('the back button also works in a browser that cannot look into its history', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }))
  await openStation(page)
  await appBack(page).click()
  await expect(title(page)).toHaveText('Lernen')
  await appBack(page).click()
  await expect(title(page)).toHaveText('Die Würfelmaus')
})

test('the back button opens a new tab with the usual key', async ({ page, context }) => {
  await page.goto('./#/lernen/1')
  const newTab = context.waitForEvent('page')
  await appBack(page).click({ modifiers: ['ControlOrMeta'] })
  await expect(title(await newTab)).toHaveText('Lernen')
  await expect(title(page)).toHaveText(/^1\. /)
})

test('the keyboard focus goes to the next station on the way up from a station opened by its address', async ({
  page,
}) => {
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Zurück' }).press('Enter')
  await expect(page.locator('.next a')).toBeFocused()
})
