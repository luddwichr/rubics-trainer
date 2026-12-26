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
 * Each worktree gets a fixed port, because Playwright would otherwise test the server of another one.
 * Two worktrees share a port only by a rare chance.
 */
export function portOf(root: string): number {
  if (!isLinkedWorktree(root)) {
    return MAIN_PORT
  }
  const hash = createHash('sha256').update(root).digest().readUInt32BE()
  return FIRST_WORKTREE_PORT + (hash % WORKTREE_PORTS)
}

export const PORT = Number(process.env['PORT'] ?? portOf(join(import.meta.dirname, '..')))
