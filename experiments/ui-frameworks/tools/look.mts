// look.mts: the cube after two sideways looks, compared with main. Builds every version in eval/ first.
import { execFile } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { promisify } from 'node:util'
const H = homedir() + '/experiments/',
  run = promisify(execFile)
const { chromium } = createRequire(H + 'eval/main/project/package.json')('@playwright/test')
const { serve } = await import(H + 'eval/main/project/scripts/serve.ts')
// A cube in the middle of a tip, which the reviewer of no-tests-3 found
const stored = readFileSync(H + 'tools/look-start.json', 'utf8')
const names = readdirSync(H + 'eval').sort((a, b) => Number(b === 'main') - Number(a === 'main'))
const browser = await chromium.launch({ channel: 'chromium' })
const tool = await browser.newPage()
const shots: Record<string, string[][]> = {}
async function look(port: number) {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const p = await c.newPage(),
    url = `http://127.0.0.1:${port}/rubics-trainer/`
  await p.goto(url)
  await p.evaluate((s: string) => localStorage.setItem('wuerfelmaus', s), stored)
  await p.goto(url + '#/spielen')
  await p.reload()
  await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Tipp', exact: true }).click()
  await p.waitForTimeout(600)
  const b = (await p.locator('#cube').boundingBox())!,
    m = Math.min(b.width, b.height),
    out: string[] = []
  for (const dir of [1, -1]) {
    const dx = ((dir * 1.05) / 4.2) * m,
      x = b.x + b.width / 2 - dx / 2,
      y = b.y + b.height / 2
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx / 2, y, { steps: 5 })
    await p.mouse.move(x + dx, y, { steps: 5 })
    await p.mouse.up()
    await p.waitForTimeout(900)
    out.push(
      (await p.locator('#cube').screenshot()).toString('base64'),
      (await p.locator('.move-words').textContent()).trim(),
    )
  }
  await c.close()
  return out
}
const diff = (a: string, b: string) =>
  tool.evaluate(
    async ([a, b]: string[]) => {
      const px = async (s: string) => {
        const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob())
        const c = new OffscreenCanvas(i.width, i.height).getContext('2d')!
        c.drawImage(i, 0, 0)
        return c.getImageData(0, 0, i.width, i.height).data
      }
      const x = await px(a!),
        y = await px(b!)
      let n = Math.abs(x.length - y.length) / 4
      for (let i = 0; i < Math.min(x.length, y.length); i += 4)
        if (Math.abs(x[i]! - y[i]!) + Math.abs(x[i + 1]! - y[i + 1]!) + Math.abs(x[i + 2]! - y[i + 2]!) > 60) n++
      return n
    },
    [a, b],
  )
for (let i = 0; i < names.length; i += 4)
  await Promise.all(
    names.slice(i, i + 4).map(async (n) => {
      const P = H + `eval/${n}/project`
      try {
        await run('npx', ['vite', 'build', '--logLevel', 'error', '--outDir', `/tmp/look/${n}`, '--emptyOutDir'], {
          cwd: P,
        })
      } catch (e) {
        return void console.log(n, 'BUILD', String(e).slice(0, 300))
      }
      const s = await serve(`/tmp/look/${n}`, 0)
      shots[n] = [await look(s.address().port), await look(s.address().port)]
      s.close()
      s.closeAllConnections()
    }),
  )
for (const n of names)
  if (shots[n]) {
    const r = []
    for (const s of shots[n])
      r.push(await diff(shots['main']![0]![0]!, s[0]!), await diff(shots['main']![0]![2]!, s[2]!))
    console.log(
      n.padEnd(14),
      'pixels that differ (right, left, twice):',
      r.join(' '),
      '|',
      shots[n][0]![1],
      '|',
      shots[n][0]![3],
    )
  }
await browser.close()
