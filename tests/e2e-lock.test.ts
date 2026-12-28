import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { lock } from '../scripts/e2e-lock.ts'

const MODULE = join(import.meta.dirname, '..', 'scripts', 'e2e-lock.ts')

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  server.close()
  await once(server, 'close')
  return port
}

/** Another process that holds the lock until it is killed */
async function startHolder(port: number) {
  const code = `
    import { lock } from ${JSON.stringify(MODULE)}
    await lock(${port}, 0)
    console.log('locked')
    setInterval(() => {}, 1000)`
  const holder = spawn(process.execPath, ['--input-type=module', '--eval', code], {
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await once(holder.stdout, 'data')
  return holder
}

describe('lock of the e2e tests', () => {
  it('waits for another run, and gets the lock even when that run is killed', async (t) => {
    const messages = t.mock.method(console, 'error', () => {})
    const port = await freePort()
    const holder = await startHolder(port)
    let isLocked = false
    const waiting = lock(port, 10_000).then(() => (isLocked = true))
    while (!messages.mock.callCount()) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    assert.equal(isLocked, false)
    holder.kill('SIGKILL')
    await waiting
    assert.equal(messages.mock.callCount(), 1)
  })

  it('gives up when the other run takes too long', async () => {
    const port = await freePort()
    const holder = await startHolder(port)
    await assert.rejects(lock(port, 0), /Other e2e tests still run/)
    holder.kill()
  })
})
