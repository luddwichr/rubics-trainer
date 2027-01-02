// mix.mts: "Mischen" tapped during the turn that solves the cube. Nothing gets mixed, so the mouse should say that the cube is tidy, not that the user has made it.
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
const H = homedir() + '/experiments/'
const { chromium } = createRequire(H + 'eval/main/project/package.json')('@playwright/test')
const { serve } = await import(H + 'eval/main/project/scripts/serve.ts')
const b = await chromium.launch({ channel: 'chromium' })
const names = readdirSync('/tmp/look')
async function one(n: string) {
  const s = await serve(`/tmp/look/${n}`, 0),
    r: string[] = []
  for (let i = 0; i < 2; i++) {
    const c = await b.newContext({ viewport: { width: 412, height: 780 }, serviceWorkers: 'block' }),
      p = await c.newPage()
    await p.goto(`http://127.0.0.1:${s.address().port}/rubics-trainer/#/spielen`)
    await p.getByText('Hier ist alles ordentlich').waitFor()
    await p.keyboard.press('f')
    await p.getByText('Als Nächstes kommt:').waitFor()
    await p.waitForTimeout(300)
    await p.evaluate(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F', shiftKey: true, bubbles: true }))
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      ;[...document.querySelectorAll('button')].find((x) => x.textContent === 'Mischen')!.click()
    })
    await p.waitForTimeout(1200)
    r.push(
      (await p.getByText('Juhu, du hast es geschafft').isVisible())
        ? 'WRONG'
        : (await p.getByText('Hier ist alles ordentlich').isVisible())
          ? 'tidy'
          : 'other: ' + (await p.getByTestId('panel').innerText()).slice(0, 60),
    )
    await c.close()
  }
  s.close()
  s.closeAllConnections()
  return n.padEnd(14) + r.join(' ')
}
for (let i = 0; i < names.length; i += 5) console.log((await Promise.all(names.slice(i, i + 5).map(one))).join('\n'))
await b.close()
