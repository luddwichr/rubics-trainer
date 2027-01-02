import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const require = createRequire('/path/to/the/app/package.json')
const { chromium } = require('@playwright/test')
const MOTION = process.env.MOTION ?? 'reduce'
const [W, H] = (process.env.SIZE ?? '390x844').split('x').map(Number)
const only = process.argv[2]
const browser = await chromium.launch({
  channel: 'chromium',
  args: [
    '--autoplay-policy=document-user-activation-required',
    ...(process.env.NOGL ? ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'] : ['--enable-unsafe-swiftshader']),
  ],
})
const SIDES = 1
const init = () => {
  let s = 42
  Math.random = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
  window.__log = []
  const f = window.fetch
  window.fetch = (...a) => {
    const u = String(a[0].url ?? a[0])
    if (u.includes('audio/')) window.__log.push('load ' + u.split('/').pop())
    return f(...a)
  }
  const st = AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.stop = function (...a) {
    window.__log.push('stop')
    return st.apply(this, a)
  }
  const siv = Element.prototype.scrollIntoView
  Element.prototype.scrollIntoView = function (o) {
    window.__log.push('scroll ' + this.className + ' ' + o?.block)
    return siv.call(this, o)
  }
  navigator.vibrate = () => {
    window.__log.push('vibrate')
    return true
  }
  const c = document.createElement('canvas')
  c.width = 1280
  c.height = 720
  const RGB = { y: '#e1cd2d', w: '#d7d7d7', g: '#239650', o: '#f07828', b: '#1e55af', r: '#b9232d' }
  window.__show = (colors) => {
    const x = c.getContext('2d')
    x.fillStyle = '#222'
    x.fillRect(0, 0, 1280, 720)
    window.__colors = colors
  }
  const paint = () => {
    const x = c.getContext('2d')
    const n = (720 * 0.8) / 3
    ;[...(window.__colors ?? 'ggggggggg')].forEach((k, i) => {
      x.fillStyle = RGB[k]
      const size = 720 * 2
      x.fillRect(640 - n * 1.5 + (i % 3) * n, 360 - n * 1.5 + Math.floor(i / 3) * n, n, n)
    })
  }
  setInterval(paint, 50)
  paint()
  navigator.mediaDevices.getUserMedia = async () => {
    if (window.__noCam) throw new Error('no')
    const m = c.captureStream(30)
    m.getTracks().forEach((t) => {
      const o = t.stop.bind(t)
      t.stop = () => {
        window.__log.push('camera off')
        o()
      }
    })
    return m
  }
}
const dump = () => {
  const walk = (n) => {
    if (n.nodeType === 3) {
      const t = n.data.replace(/\s+/g, ' ')
      return t.trim() ? t.trim() : null
    }
    if (n.nodeType !== 1) return null
    const tag = n.localName
    const a = {}
    for (const { name, value } of n.attributes) {
      if (name === 'data-name' || name === 'muted') continue
      let v = value
      if (name === 'class')
        v = v
          .split(/\s+/)
          .filter(Boolean)
          .filter((x) => x !== 'refused')
          .sort()
          .join(' ')
      if (name === 'src')
        v = new URL(v, document.baseURI).pathname
          .split('/')
          .pop()
          .replace(/-[\w-]{8}\./, '.')
      if (name === 'style') v = v.replace(/\s/g, '')
      if ((name === 'class' || name === 'transform' || name === 'style') && !v) continue
      if (name === 'value') continue
      a[name] = v
    }
    if (tag === 'canvas') (delete a.width, delete a.height)
    if (tag === 'input') a.checked = n.checked
    if (tag === 'select') a.selected = n.selectedIndex
    if (tag === 'option') delete a.selected
    let kids = [...n.childNodes].map(walk).filter((x) => x !== null)
    if (tag === 'textarea') kids = [n.value.replace(/"version":"[^"]*"/, '')]
    // the arrow of a move is always in a group now
    if (tag === 'svg' && a.class === 'move')
      kids = kids.map((k) =>
        k.startsWith('<path')
          ? '<g ' + (k.match(/transform="[^"]*"/)?.[0] ?? '') + '>' + k.replace(/ ?transform="[^"]*"/, '') + '</g>'
          : k,
      )
    if (tag === 'p' || tag === 'a' || tag === 'li') kids = [kids.join(' ').replace(/> /g, '>').replace(/ \./g, '.')]
    const at = Object.keys(a)
      .sort()
      .map((k) => `${k}="${a[k]}"`)
      .join(' ')
    return `<${tag} ${at}>\n${kids.join('\n')}\n</${tag}>`.replace(' >', '>')
  }
  const f = document.activeElement
  const panel = document.querySelector('.panel')
  const log = window.__log.splice(0)
  return {
    title: document.title,
    view: document.body.dataset.view,
    hash: location.hash,
    history: history.length,
    focus:
      f === document.body
        ? 'body'
        : `${f.localName}.${f.className} ${f.getAttribute('aria-label') ?? f.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)}`,
    scroll: Math.round(panel.scrollTop),
    log,
    storage: localStorage.getItem('wuerfelmaus'),
    dom: [...document.querySelectorAll('.bar, .panel, .stage')]
      .map((x) => walk(x))
      .join('')
      .replace(/\s*\n\s*/g, '')
      .replace(/> +/g, '>')
      .replace(/ +</g, '<')
      .replace(/um \d\d:\d\d/, '')
      .replace(/(<\/?[^>]+>)/g, '\n$1'),
    confetti: [...document.querySelectorAll('.confetti')].map(walk).join('\n').slice(0, 900),
  }
}
const find = (p, name) =>
  p
    .evaluateHandle(
      (n) =>
        [...document.querySelectorAll('button, a, summary')].find(
          (x) =>
            (x.checkVisibility() &&
              (x.getAttribute('aria-label') ?? x.textContent.trim().replace(/\s+/g, ' ')) === n) ||
            x.querySelector('strong')?.textContent === n,
        ) ?? null,
      name,
    )
    .then((h) => h.asElement() ?? Promise.reject(new Error('missing ' + name)))
const press =
  (name, key = 'Enter') =>
  async (p) => {
    await (await find(p, name)).focus()
    await p.keyboard.press(key)
  }
const click = (name) => async (p) => (await find(p, name)).click()
const keys =
  (...k) =>
  async (p) => {
    for (const x of k) {
      await p.keyboard.press(x)
      await p.waitForTimeout(MOTION === 'reduce' ? 750 : 950)
    }
  }
const js = (fn, arg) => (p) => p.evaluate(fn, arg)
const hash = (h) =>
  js((x) => {
    location.hash = x
  }, h)
const show = (c) => async (p) => {
  await p.evaluate((x) => {
    window.__colors = x
  }, c)
  await p.waitForTimeout(500)
}
const drag =
  (dx, dy, ox = 0, oy = 0) =>
  async (p) => {
    const b = await p.locator('#cube').boundingBox()
    const x = b.x + b.width / 2 + ox,
      y = b.y + b.height / 2 + oy
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 })
    await p.mouse.move(x + dx, y + dy, { steps: 4 })
    await p.mouse.up()
  }
const tap = (ox, oy) => async (p) => {
  const b = await p.locator('#cube').boundingBox()
  await p.mouse.click(b.x + b.width / 2 + ox, b.y + b.height / 2 + oy)
}
const wait = (ms) => (p) => p.waitForTimeout(ms)
const rep = (n, ...s) => Array.from({ length: n }, () => s).flat()
const all = JSON.stringify({ stars: [0, 1, 2, 3, 4, 5, 6, 7, 8], smiles: [1, 3] })
const noread = (o = {}) => JSON.stringify({ readsAloud: false, ...o })
// a cube of "Spielen", one R from being solved
const S = {
  lateRead: ['#/lernen/0', noread(), [press('Vorlesen'), press('Weiter'), wait(9000), press('Vorlesen'), wait(8000)]],
  read: ['#/lernen/0', null, [press('Vorlesen'), wait(9500), press('Weiter')]],
  views: [
    '#/',
    all,
    [
      hash('#/lernen'),
      hash('#/lernen/3'),
      hash('#/lernen/5'),
      hash('#/lernen/2/ueben'),
      hash('#/spielen'),
      press('Merkzettel'),
      hash('#/mein-wuerfel'),
      press('Selbst anmalen'),
      hash('#/merkzettel'),
      (p) => p.emulateMedia({ media: 'print' }),
      (p) => p.emulateMedia({ media: 'screen' }),
      hash('#/einstellungen'),
      hash('#/ueber'),
    ],
  ],
  nogl: ['#/spielen', null, [press('Vorlesen'), press('Rabe'), hash('#/lernen')]],
  home: [
    '',
    null,
    [
      press('Vorlesen'),
      click('Lernen'),
      click('Zurück'),
      press('Über die App'),
      press('Zurück'),
      press('Einstellungen'),
      press('Zurück'),
      press('Merkzettel'),
      js(() => history.back()),
      hash('#/'),
      hash('#/quatsch'),
      press('Rabe'),
      wait(6500),
      press('Rabe'),
      press('Rabe'),
      click('Spielen'),
    ],
  ],
  journey: ['#/lernen', JSON.stringify({ stars: [0, 1, 2, 3, 4], smiles: [2] }), [press('Zurück')]],
  journeyAll: ['#/lernen', all, []],
  station0: [
    '#/lernen/0',
    null,
    [
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      press('Dreh!'),
      ...rep(3, press('Dreh!')),
      press('Zurück'),
      press('Weiter'),
      ...rep(8, press('Dreh!')),
      press('Noch einmal'),
      press('Weiter'),
      press('Weiter'),
    ],
  ],
  station3: [
    '#/lernen/3',
    noread(),
    [
      ...rep(2, press('Weiter')),
      press('Dreh!'),
      drag(60, 0),
      drag(0, -80, 40, 40),
      ...rep(4, press('Dreh!')),
      press('Weiter'),
      press('Zurück'),
      press('Vorlesen'),
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      press('Weiter'),
      wait(300),
      js(() => location.reload()),
      wait(800),
      press('Zurück'),
    ],
  ],
  stations: [
    '#/lernen/1',
    noread(),
    [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [
        hash(`#/lernen/${n}`),
        ...rep(3, async (p) => {
          const b = p.locator('.toolbar .button', { hasText: 'Weiter' })
          if (await b.count()) {
            await b.focus()
            await p.keyboard.press('Enter')
          }
        }),
        async (p) => {
          const b = p.getByText('Dreh!', { exact: true })
          if (await b.count()) await b.click()
        },
      ]),
    ],
  ],
  last: [
    '#/lernen/9',
    null,
    [
      ...rep(5, async (p) => {
        const b = p.locator('.toolbar .button', { hasText: /Weiter|Fertig/ })
        if (await b.count()) {
          await b.focus()
          await p.keyboard.press('Enter')
        }
      }),
    ],
  ],
  exercise: [
    '#/lernen/1/ueben',
    null,
    [
      press('Tipp'),
      press('Vorlesen'),
      press('Dreh!'),
      keys('r', 'R', 'Shift+R', 'l'),
      press('Zug zurück'),
      press('Zug zurück'),
      ...rep(8, press('Zug zurück', 'Space')).slice(0, 2),
      ...rep(40, async (p) => {
        const b = p.locator('.toolbar .main')
        if (await b.count()) {
          await b.focus()
          await p.keyboard.press('Enter')
        }
      }),
      press('Vorlesen'),
      press('Noch einmal'),
      press('Neu anfangen'),
      press('Erklären'),
      wait(200),
      press('Zurück'),
    ],
  ],
  exercise8: [
    '#/lernen/8/ueben',
    noread({ stars: [0] }),
    [
      press('Tipp'),
      ...rep(90, async (p) => {
        const b = p.locator('.toolbar .main')
        if (await b.count()) {
          await b.focus()
          await p.keyboard.press('Enter')
        }
      }),
      press('Zu deinem Würfel'),
    ],
  ],
  play: [
    '#/spielen',
    null,
    [
      keys('u'),
      press('Vorlesen'),
      keys('Shift+U'),
      press('Mischen'),
      wait(2600),
      press('Merkzettel'),
      press('Merkzettel'),
      press('Tipp'),
      press('Merkzettel'),
      keys('f', 'y'),
      press('Tipp'),
      keys('f'),
      press('Dreh!'),
      drag(100, 0, 0, 160),
      drag(0, 170, 170, 0),
      drag(-40, 70, -20, 20),
      press('Zug zurück'),
      press('Zug zurück'),
      js(() => location.reload()),
      wait(900),
      press('Tipp'),
      press('Mischen'),
      wait(2600),
      hash('#/'),
      hash('#/spielen'),
    ],
  ],
  playEnd: [
    '#/spielen',
    JSON.stringify({ play: { state: 'byybyyroobbbwooyggywwygggggooowwrbbrrrgrrgybwrrwybwwoo'.split('') } }),
    [
      keys('Shift+R'),
      press('Tipp'),
      press('Merkzettel'),
      keys('u', 'Shift+U'),
      ...rep(50, async (p) => {
        const b = p.locator('.toolbar .main')
        if (await b.count()) {
          await b.focus()
          await p.keyboard.press('Enter')
        }
      }),
    ],
  ],
  mycube: [
    '#/mein-wuerfel',
    null,
    [
      press('Selbst anmalen'),
      press('Rot, 1'),
      tap(-40, 30),
      tap(-40, -100),
      press('Fertig'),
      press('Fertig'),
      press('Orange, 1'),
      tap(20, 30),
      press('Umdrehen'),
      keys('ArrowDown', 'ArrowDown', '3', 'ArrowDown', 'ArrowLeft', '4', 'ArrowLeft'),
      press('Umdrehen'),
      drag(150, 0, 0, 170),
      tap(-40, 30),
      js(() => location.reload()),
      wait(900),
      press('Weiter'),
      press('Kamera'),
      wait(600),
      js(() => location.reload()),
      wait(900),
      press('Neu anfangen'),
    ],
  ],
  scan: [
    '#/mein-wuerfel',
    null,
    [
      press('Kamera'),
      wait(900),
      show('ggggggggg'),
      press('Foto'),
      show('ooooooooo'),
      press('Foto'),
      press('Seite Grün, fertig'),
      press('Seite Rot'),
      show('rrrrrrrrr'),
      press('Foto'),
      show('bbbbbbbbb'),
      press('Foto'),
      show('yyyyyyyyy'),
      press('Foto'),
      show('wwwwwwwww'),
      press('Foto'),
      wait(500),
      press('Kamera'),
      wait(900),
      press('Seite Weiß, fertig'),
      press('Anmalen'),
      press('Fertig'),
      press('Noch ein Würfel'),
    ],
  ],
  scanLeave: ['#/mein-wuerfel', null, [press('Kamera'), wait(900), press('Zurück')]],
  scanBad: [
    '#/mein-wuerfel',
    null,
    [
      js(() => {
        window.__noCam = true
      }),
      press('Kamera'),
      wait(500),
      press('Noch einmal'),
      wait(500),
      press('Selbst anmalen'),
    ],
  ],
  wrong: [
    '#/mein-wuerfel',
    JSON.stringify({
      draft: {
        state: 'yyyyyyyyyooooooooogggggggggwwwwwwwwwrrrrrrrrrbbbbbbbbb'
          .split('')
          .map((c, i) => (i === 45 ? 'r' : i === 38 ? 'b' : c)),
        photos: [null, null, null, null, null, null],
        painted: [],
      },
    }),
    [
      press('Weiter'),
      press('Fertig'),
      wait(900),
      press('Fertig'),
      wait(700),
      press('Rot, 9'),
      tap(-40, 30),
      press('Fertig'),
      wait(700),
    ],
  ],
  solve: [
    '#/mein-wuerfel',
    JSON.stringify({ mine: { state: 'byybyyroobbbwooyggywwygggggooowwrbbrrrgrrgybwrrwybwwoo'.split('') } }),
    [
      press('Weiter'),
      keys('b', 'f'),
      press('Dreh!'),
      press('Zug zurück'),
      ...rep(60, async (p) => {
        const b = p.locator('.toolbar .main')
        if (await b.count()) {
          await b.focus()
          await p.keyboard.press('Enter')
        }
      }),
      press('Alles lernen'),
    ],
  ],
  sheet: [
    '#/merkzettel',
    null,
    [
      async (p) => {
        const b = p.locator('.trial .button').nth(4)
        await b.focus()
        await p.keyboard.press('Enter')
      },
      press('Dreh!'),
      async (p) => {
        const b = p.locator('.trial .button', { hasText: 'Ausprobieren' }).nth(1)
        await b.focus()
        await p.keyboard.press('Enter')
      },
      ...rep(8, async (p) => {
        const b = p.getByText('Dreh!', { exact: true })
        if (await b.count()) {
          await p.locator('.trial .main').focus()
          await p.keyboard.press('Enter')
        }
      }),
      press('Noch einmal'),
      press('Noch einmal'),
      press('Schließen'),
      async (p) => {
        const b = p.locator('.trial .button').last()
        await b.focus()
        await p.keyboard.press('Enter')
      },
      press('Zurück'),
    ],
  ],
  settings: [
    '#/einstellungen',
    JSON.stringify({ stars: [0, 1], draft: { state: [] } }),
    [
      async (p) => p.getByLabel('Nein').check(),
      async (p) => p.locator('select').selectOption({ index: 3 }),
      press('Sterne löschen'),
      press('Nein, behalten'),
      press('Sterne löschen'),
      press('Ja, löschen'),
      press('Zurück'),
      hash('#/merkzettel'),
      hash('#/lernen/2'),
      hash('#/mein-wuerfel'),
    ],
  ],
  about: [
    '#/ueber',
    null,
    [
      press('Andere Anleitungen'),
      press('Als App installieren'),
      press('Steuerung mit der Tastatur'),
      press('Fehler melden'),
      press('Daten kopieren'),
      js(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('no'))
      }),
      press('Daten kopieren'),
      press('Version'),
      press('Nach Updates suchen'),
    ],
  ],
}
async function run(base, tag, name) {
  const [h, storage, steps] = S[name]
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    reducedMotion: MOTION === 'reduce' ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
    permissions: ['clipboard-write'],
    timezoneId: 'Europe/Berlin',
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(3000)
  const errors = []
  page.on(
    'console',
    (m) =>
      ['error', 'warning'].includes(m.type()) &&
      !/GPU stall|GL Driver|Service Worker reg/.test(m.text()) &&
      errors.push(m.text()),
  )
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.stack))
  await page.addInitScript(init)
  await page.addInitScript((s) => {
    if (!sessionStorage.x) {
      sessionStorage.x = 1
      if (s) localStorage.setItem('wuerfelmaus', s)
    }
  }, storage)
  await page.goto(base + h)
  await page.waitForTimeout(900)
  const out = [],
    shots = []
  const snap = async () => {
    out.push(await page.evaluate(dump))
    if (MOTION === 'reduce') shots.push(await page.screenshot())
  }
  await snap()
  for (const [i, s] of steps.entries()) {
    try {
      await s(page)
    } catch (e) {
      out.push({ stepError: i + ' ' + String(e.message).slice(0, 150) })
    }
    await page.waitForTimeout(MOTION === 'reduce' ? 750 : 1000)
    await snap()
  }
  await ctx.close()
  return { out, shots, errors }
}
const names = only ? only.split(',') : Object.keys(S)
let bad = 0
import { mkdirSync } from 'node:fs'
const DIR = '/tmp/wm/run-' + Date.now() + '-' + process.pid
mkdirSync(DIR, { recursive: true })
const helper = await browser.newPage()
const diff = (x, y) =>
  helper.evaluate(
    async ([p, q]) => {
      const px = async (d) => {
        const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob())
        const c = new OffscreenCanvas(i.width, i.height).getContext('2d')
        c.drawImage(i, 0, 0)
        return c.getImageData(0, 0, i.width, i.height)
      }
      const [a, b] = [await px(p), await px(q)]
      let n = 0,
        x0 = 1e9,
        y0 = 1e9,
        x1 = -1,
        y1 = -1
      for (let i = 0; i < a.data.length; i += 4) {
        if (Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k]))) > 24) {
          n++
          const X = (i / 4) % a.width,
            Y = Math.floor(i / 4 / a.width)
          x0 = Math.min(x0, X)
          x1 = Math.max(x1, X)
          y0 = Math.min(y0, Y)
          y1 = Math.max(y1, Y)
        }
      }
      return { n, box: [x0, y0, x1, y1] }
    },
    [x.toString('base64'), y.toString('base64')],
  )
await Promise.all(
  names.map(async (name) => {
    const [a, b] = await Promise.all([
      run('http://127.0.0.1:4191/rubics-trainer/', 'old', name),
      run(process.env.NEW ?? 'http://127.0.0.1:4192/rubics-trainer/', 'new', name),
    ])
    const lines = []
    a.out.forEach((x, i) => {
      const y = b.out[i] ?? {}
      if (x.stepError) lines.push(`${name}#${i} old step ${x.stepError}`)
      if (y.stepError) lines.push(`${name}#${i} new step ${y.stepError}`)
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
        const [p, q] = [JSON.stringify(x[k]), JSON.stringify(y[k])]
        if (p !== q && k !== 'stepError') {
          if (k === 'dom' && x.dom && y.dom) {
            const [l, m] = [x.dom.split('\n'), y.dom.split('\n')]
            const j = l.findIndex((t, n) => t !== m[n])
            lines.push(`${name}#${i} dom L${j}: ${l.slice(j, j + 2).join('')}  ||  ${m.slice(j, j + 2).join('')}`)
          } else lines.push(`${name}#${i} ${k}: ${p?.slice(0, 300)}  ||  ${q?.slice(0, 300)}`)
        }
      }
    })
    for (const [i, s] of a.shots.entries()) {
      if (b.shots[i] && !s.equals(b.shots[i])) {
        const { n, box } = await diff(s, b.shots[i])
        if (n) {
          lines.push(`${name}#${i} pixels differ: ${n} in ${box}`)
          writeFileSync(`${DIR}/${name}-${i}-old.png`, s)
          writeFileSync(`${DIR}/${name}-${i}-new.png`, b.shots[i])
        }
      }
    }
    if (b.errors.length) lines.push('NEW ERRORS ' + b.errors.slice(0, 5).join(' | '))
    if (a.errors.length) lines.push('OLD ERRORS ' + a.errors.slice(0, 5).join(' | '))
    bad += lines.length
    console.log(`== ${name}: ${a.out.length} states, ${lines.length} differences`)
    console.log(lines.slice(0, Number(process.env.MAX ?? 12)).join('\n'))
  }),
)
await browser.close()
console.log(DIR)
