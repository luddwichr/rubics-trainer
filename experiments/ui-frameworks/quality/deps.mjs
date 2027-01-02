// deps.mjs <project folder>: reach and cycles of the modules in src/app. Parts of a component count as one module.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const P = process.argv[2]
process.chdir(P)
const { build } = await import(pathToFileURL(createRequire(P + '/package.json').resolve('vite')).href)
const g = new Map()
await build({
  logLevel: 'silent',
  build: { write: false },
  plugins: [
    {
      name: 'deps',
      buildEnd() {
        const key = (i) =>
          i.includes('/src/app/') && !i.includes('node_modules')
            ? i.split('?')[0].replace(/^\0/, '').split('/src/app/')[1]
            : null
        for (const id of this.getModuleIds()) {
          const k = key(id)
          if (!k) continue
          const s = g.get(k) ?? new Set()
          g.set(k, s)
          const m = this.getModuleInfo(id)
          for (const d of [...m.importedIds, ...m.dynamicallyImportedIds]) {
            const t = key(d)
            if (t && t !== k) s.add(t)
          }
        }
      },
    },
  ],
}).catch((e) => {
  if (!g.size) throw e
})
let sum = 0,
  cyc = []
for (const k of g.keys()) {
  const seen = new Set(),
    q = [...g.get(k)]
  while (q.length) {
    const x = q.pop()
    if (seen.has(x)) continue
    seen.add(x)
    q.push(...(g.get(x) ?? []))
  }
  if (seen.has(k)) cyc.push(k)
  seen.delete(k)
  sum += seen.size / (g.size - 1 || 1)
}
console.log(
  P.split('/').at(-2).padEnd(14),
  'modules',
  g.size,
  'reach',
  (sum / g.size).toFixed(2),
  'in cycles',
  cyc.length,
  cyc.slice(0, 4).join(' '),
)
