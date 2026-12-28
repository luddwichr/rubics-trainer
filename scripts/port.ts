import { createHash } from 'node:crypto'
import { statSync } from 'node:fs'
import { join } from 'node:path'

const MAIN_PORT = 4174
// Browsers block none of these ports, and Linux does not hand them out to other connections
const FIRST_WORKTREE_PORT = 20_000
const WORKTREE_PORTS = 10_000

/** In a linked worktree, `.git` is a file that points to the main checkout. */
function isLinkedWorktree(root: string): boolean {
  return !!statSync(join(root, '.git'), { throwIfNoEntry: false })?.isFile()
}

/**
 * Each worktree gets fixed ports, because Playwright would otherwise test the server of another one.
 * Two worktrees share a port only by a rare chance.
 */
export function portOf(root: string): number {
  if (!isLinkedWorktree(root)) {
    return MAIN_PORT
  }
  const hash = createHash('sha256').update(root).digest().readUInt32BE()
  return FIRST_WORKTREE_PORT + (hash % WORKTREE_PORTS)
}

const CHECKOUT_PORT = portOf(join(import.meta.dirname, '..'))
const CHOSEN_PORT = process.env['PORT']

/** For `npm run serve`, which serves dist/ */
export const PORT = Number(CHOSEN_PORT ?? CHECKOUT_PORT)
// Not the port above, because the service worker of a build would answer there.
export const DEV_PORT = PORT + 1
// A server that already runs for the e2e tests has another build.
export const COVERAGE_PORT = PORT + 2
// The coverage chooses another port, but shares test-results/ with the other runs, so the lock ignores the choice.
export const E2E_LOCK_PORT = CHECKOUT_PORT + 3
export const E2E_PORT = CHOSEN_PORT ? PORT : PORT + 4
