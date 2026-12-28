import { expect, test } from './fixtures'

test('tells about other guides, offline use, the home screen, the keys, the use of AI and the version, also on a phone held sideways', async ({
  page,
  app,
  about,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await app.open()
  await app.entry('Über die App').click()
  await expect(app.title).toHaveText('Über die App')
  await expect(about.titles).toHaveText([
    'Andere Anleitungen',
    'Ohne Internet',
    'Auf dem Startbildschirm',
    'Mit der Tastatur',
    'Mit KI gemacht',
    'Version',
  ])
  await about.openAllEntries()
  await expect(page.getByText('Qwen3-TTS (1.7B)')).toBeVisible()
  await expect(page.getByText(/^Erstellt am \d{1,2}\. \p{L}+ \d{4} um \d{2}:\d{2} Uhr$/u)).toBeVisible()
  await expect(page.getByText(`Commit: ${process.env['GITHUB_SHA']?.slice(0, 7) ?? 'lokal'}`)).toBeVisible()
  await expect(about.keys).toHaveText([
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

test('an entry is closed at first, and opens by tap and closes by key', async ({ page, about }) => {
  await about.openAbout()
  const title = about.title('Ohne Internet')
  const text = page.getByText('Nach dem ersten Besuch')
  await expect(title).toBeVisible()
  await expect(text).toBeHidden()
  await title.click()
  await expect(text).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(text).toBeHidden()
})

test('every link to another site opens in a new tab and is big enough to tap', async ({ page, about }) => {
  await about.openAbout()
  await about.openAllEntries()
  for (const [name, address] of [
    ['Wikibooks', 'https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner'],
    ['CubeSolve', 'https://cubesolve.com/wie-man-einen-zauberwurfel-rubiks-cube-lost-de/'],
    ['Ruwix (Englisch)', 'https://ruwix.com/the-rubiks-cube/how-to-solve-the-rubiks-cube-beginners-method/'],
    ['Android mit Chrome', 'https://support.google.com/chrome/answer/9658361?hl=de&co=GENIE.Platform%3DAndroid'],
    ['Android mit Firefox', 'https://support.mozilla.org/de/kb/verwendung-von%20web-apps-in-firefox-fur-android'],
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
