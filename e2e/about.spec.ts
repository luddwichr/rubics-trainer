import { expect, test } from './fixtures'

test('tells about offline use, the home screen, the keys and the use of AI, also on a phone held sideways', async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await app.open()
  await app.entry('Über die App').click()
  await expect(app.title).toHaveText('Über die App')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Ohne Internet',
    'Auf dem Startbildschirm',
    'Mit der Tastatur',
    'Mit KI gemacht',
  ])
  await expect(page.getByText('Qwen3-TTS (1.7B)')).toBeVisible()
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

test('every link to another site opens in a new tab and is big enough to tap', async ({ page, app }) => {
  await app.open('#/ueber')
  for (const [name, address] of [
    ['Anleitung bei Wikibooks', 'https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner'],
    ['Android mit Chrome', 'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DAndroid'],
    ['iPhone mit Safari', 'https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios'],
    ['Quelltext auf GitHub', 'https://github.com/luddwichr/rubics-trainer'],
  ] as const) {
    const link = page.getByRole('link', { name })
    await expect.soft(link).toHaveAttribute('href', address)
    await expect.soft(link).toHaveAttribute('target', '_blank')
    await expect.soft(link).toHaveAttribute('rel', 'noopener')
    expect.soft((await link.boundingBox())?.height, name).toBeGreaterThanOrEqual(44)
  }
})
