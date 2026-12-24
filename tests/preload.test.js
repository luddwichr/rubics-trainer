import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { test } from 'node:test'

const DIST = new URL('../dist/', import.meta.url)

test('the page preloads every module except the first one', async () => {
  const page = await readFile(new URL('index.html', DIST), 'utf8')
  const preloaded = [...page.matchAll(/rel="modulepreload" href="js\/([^"]+)"/g)].map(([, file]) => file)
  const files = await readdir(new URL('js/', DIST), { recursive: true })
  const modules = files.filter((file) => file.endsWith('.js') && file !== 'main.js')
  assert.deepEqual(preloaded.toSorted(), modules.toSorted())
})
