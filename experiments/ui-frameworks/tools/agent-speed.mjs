import { chromium } from '/path/to/the/app/node_modules/@playwright/test/index.mjs'
const U = { old: 'http://127.0.0.1:4190/rubics-trainer/', new: 'http://127.0.0.1:4180/rubics-trainer/' }
const b = await chromium.launch({ channel: 'chromium' })
const R = { old: {}, new: {} }
const add = (v, k, x) => (R[v][k] ??= []).push(x)
for (let i = 0; i < 9; i++)
  for (const v of i % 2 ? ['old', 'new'] : ['new', 'old']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    const p = await c.newPage()
    const s = await c.newCDPSession(p)
    await s.send('Network.enable')
    await s.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: 200000,
      uploadThroughput: 90000,
    })
    await s.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await p.addInitScript(() => {
      const o = new MutationObserver(() => {
        if (document.querySelector('.speech')) {
          window.__t = performance.now()
          o.disconnect()
        }
      })
      o.observe(document, { subtree: true, childList: true })
    })
    await p.goto(U[v])
    await p.waitForFunction(() => window.__t)
    add(v, 'start view (slow net, raw js)', await p.evaluate(() => window.__t))
    add(
      v,
      'first paint',
      await p.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0),
    )
    await s.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    })
    await p.reload()
    await p.waitForFunction(() => window.__t)
    add(v, 'start view (warm, cpu 4x)', await p.evaluate(() => window.__t))
    await p.waitForTimeout(300)
    const act = async (k, sel, f) => {
      const t = await p.evaluate(
        async ({ sel, f }) => {
          const t0 = performance.now()
          const done = new Promise((r) => {
            const o = new MutationObserver(() => {
              if (document.querySelector(sel)) {
                o.disconnect()
                void document.body.offsetHeight
                r(performance.now() - t0)
              }
            })
            o.observe(document.body, { subtree: true, childList: true, attributes: true })
          })
          f.startsWith('#') ? (location.hash = f) : document.querySelector(f).click()
          return done
        },
        { sel, f },
      )
      add(v, k, t)
      await p.waitForTimeout(300)
    }
    await act('open sheet', '.sheet', '#/merkzettel')
    await act('open play', '.path', '#/spielen')
    await act('mix button->card/hint', '.speech', '#/lernen/3')
    await act('open journey', '.stations', '#/lernen')
    await c.close()
  }
const med = (a) => a.toSorted((x, y) => x - y)[a.length >> 1]
for (const k of Object.keys(R.old))
  console.log(
    k.padEnd(34),
    'old',
    med(R.old[k]).toFixed(0).padStart(5),
    'new',
    med(R.new[k]).toFixed(0).padStart(5),
    'ms',
  )
await b.close()
