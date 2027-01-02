// faults.mts: five faults in every version in /tmp/look (built by look.mts). Survived means: back to the start page and into "Lernen" without a reload.
import { readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
const H = homedir() + '/experiments/'
const { chromium } = createRequire(H + 'eval/main/project/package.json')('@playwright/test')
const { serve } = await import(H + 'eval/main/project/scripts/serve.ts')
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
type P = any
const btn = (p: P, name: string) => p.getByRole('button', { name, exact: true })
const title = (p: P, text: string) => p.getByRole('heading', { level: 1, name: text }).waitFor({ timeout: 3000 })
const FAULTS: Record<string, { init?: () => void; seed?: string; route?: boolean; run: (p: P) => Promise<void> }> = {
  click: {
    run: async (p) => {
      await p.goto('./#/spielen')
      await btn(p, 'Mischen').waitFor()
      await p.evaluate(() => {
        const r = Math.random
        ;(window as any).restore = () => (Math.random = r)
        Math.random = () => {
          throw new Error('planted')
        }
      })
      await btn(p, 'Mischen').click()
      await p.waitForTimeout(300)
      await p.evaluate(() => (window as any).restore())
    },
  },
  draw: {
    seed: '{"play":{"state":5}}',
    run: async (p) => {
      await p.goto('./')
      await p.getByRole('link', { name: 'Spielen' }).click()
      await p.waitForTimeout(600)
    },
  },
  storage: {
    init: () => {
      Storage.prototype.getItem = () => {
        throw new Error('planted')
      }
      Storage.prototype.setItem = () => {
        throw new Error('planted')
      }
    },
    run: async (p) => {
      await p.goto('./#/einstellungen')
      await p.getByRole('radio', { name: 'Nein' }).first().check()
      await p.goto('./#/spielen')
      await btn(p, 'Mischen').click()
      await p.waitForTimeout(800)
    },
  },
  camera: {
    init: () => {
      const m = navigator.mediaDevices,
        get = m.getUserMedia.bind(m)
      m.getUserMedia = async (c) => {
        const s = await get(c)
        ;((window as any).tracks ??= []).push(...s.getTracks())
        return s
      }
    },
    run: async (p) => {
      await p.goto('./#/mein-wuerfel')
      await btn(p, 'Kamera').click()
      await p.waitForFunction(() => (window as any).tracks?.length)
      await p.waitForTimeout(500)
      await p.evaluate(() =>
        (window as any).tracks.forEach((t: any) => {
          t.stop()
          t.dispatchEvent(new Event('ended'))
        }),
      )
      await p.waitForTimeout(700)
    },
  },
  recording: {
    route: true,
    run: async (p) => {
      await p.goto('./#/spielen')
      await btn(p, 'Vorlesen').click()
      await p.waitForTimeout(500)
    },
  },
}
const out: Record<string, Record<string, string>> = {}
const names = readdirSync('/tmp/look')
async function one(n: string) {
  const s = await serve(`/tmp/look/${n}`, 0)
  out[n] = {}
  for (const [f, { init, seed, route, run }] of Object.entries(FAULTS)) {
    const c = await browser.newContext({
      baseURL: `http://127.0.0.1:${s.address().port}/rubics-trainer/`,
      viewport: { width: 412, height: 780 },
      serviceWorkers: 'block',
      permissions: ['camera'],
    })
    const p = await c.newPage()
    p.setDefaultTimeout(4000)
    const errors: string[] = []
    p.on('pageerror', (e: Error) => errors.push(e.message))
    if (init) await p.addInitScript(init)
    if (seed) await p.addInitScript((s: string) => localStorage.setItem('wuerfelmaus', s), seed)
    if (route) await p.route('**/*.mp3', (r: P) => r.fulfill({ status: 404 }))
    let r: string
    try {
      await run(p)
      try {
        const back = p.getByRole('link', { name: 'Zurück' })
        await back.click({ timeout: 2500 })
        await p.getByRole('link', { name: 'Lernen' }).first().click({ timeout: 2500 })
        await title(p, 'Lernen')
        const k = await p.getByTestId('panel').getByRole('listitem').count()
        r = k >= 9 ? 'survived' : `DEAD (${k} stations)`
      } catch (e) {
        r = 'DEAD'
      }
    } catch (e) {
      r = 'SETUP ' + String(e).slice(0, 160).replaceAll('\n', ' ')
    }
    out[n]![f] =
      r + (errors.length ? ` [${errors.length} uncaught: ${[...new Set(errors)].join(' / ').slice(0, 70)}]` : '')
    await c.close()
  }
  s.close()
  s.closeAllConnections()
}
for (let i = 0; i < names.length; i += 5) await Promise.all(names.slice(i, i + 5).map(one))
for (const n of names) console.log(n.padEnd(14), JSON.stringify(out[n]))
writeFileSync('faults.json', JSON.stringify(out, null, 1))
await browser.close()
