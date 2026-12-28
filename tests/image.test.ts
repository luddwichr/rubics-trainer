import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const IMAGE = /docker\.io\/library\/debian:\S+@sha256:\w+/g

async function debianImages(file: string) {
  return (await readFile(new URL(`../${file}`, import.meta.url), 'utf8')).match(IMAGE) ?? []
}

test('the tests in CI run in the image of the dev container, because the pictures in docs/ only match there', async () => {
  const images = await debianImages('.devcontainer/Dockerfile')
  assert.equal(images.length, 1)
  assert.deepEqual(await debianImages('.github/workflows/pages.yml'), images)
})
