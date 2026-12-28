import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { E2E_LOCK_PORT } from './port.ts'

const HOST = '127.0.0.1'
const LONGEST_WAIT = 180_000
// The processes that Playwright starts load its config again, and inherit this.
const LOCKED = 'E2E_LOCKED'

/** Resolves to whether the port was free. This process then keeps it until it ends. */
async function takePort(port: number): Promise<boolean> {
  const server = createServer()
  try {
    await once(server.listen(port, HOST), 'listening')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      return false
    }
    throw error
  }
  server.unref()
  return true
}

/**
 * Waits until no other process holds the lock, then holds it until this process ends.
 * The lock is a port, because the system frees it even after a crash.
 */
export async function lock(port: number, longestWait: number) {
  const end = performance.now() + longestWait
  let isWaiting = false
  while (!(await takePort(port))) {
    if (performance.now() > end) {
      throw new Error(
        `Other e2e tests still run in this checkout after ${longestWait / 1000} s, or another program uses port ${port}.`,
      )
    }
    if (!isWaiting) {
      console.error('Waiting for other e2e tests in this checkout to end')
      isWaiting = true
    }
    await sleep(200)
  }
}

/** Runs in the same checkout would replace the build, the server and the results of each other. */
export async function lockE2e() {
  if (!process.env[LOCKED]) {
    await lock(E2E_LOCK_PORT, LONGEST_WAIT)
    process.env[LOCKED] = 'true'
  }
}
