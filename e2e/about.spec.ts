import { expect, test } from './fixtures'

test('tells about offline use, the home screen and the use of AI, also on a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./')
  await page.getByRole('link', { name: 'Über die App' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Über die App' })).toBeVisible()
  for (const name of ['Ohne Internet', 'Auf dem Startbildschirm', 'Mit der Tastatur', 'Mit KI gemacht']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  }
  await expect(page.getByText('Qwen3-TTS (1.7B)')).toBeVisible()
})

test('tells which keys turn the cube', async ({ page }) => {
  await page.goto('./#/ueber')
  await expect(page.getByRole('listitem')).toHaveText([
    'R rechts hoch',
    'L links runter',
    'U oben nach links',
    'D unten nach rechts',
    'F vorne rechts herum',
    'B hinten nach links',
    'Y ganzer Würfel nach links',
    'X auf den Kopf stellen',
  ])
})

for (const [name, address] of [
  ['Anleitung bei Wikibooks', 'https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner'],
  ['Android mit Chrome', 'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DAndroid'],
  ['iPhone mit Safari', 'https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios'],
  ['Quelltext auf GitHub', 'https://github.com/luddwichr/rubics-trainer'],
] as const) {
  test(`"${name}" opens in a new tab`, async ({ page }) => {
    await page.goto('./#/ueber')
    const link = page.getByRole('link', { name })
    await expect(link).toHaveAttribute('href', address)
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener')
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
}
