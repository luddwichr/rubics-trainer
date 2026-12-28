import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { portOf } from '../scripts/port.ts'

describe('port of the local server', () => {
  let folder: string

  before(() => {
    folder = mkdtempSync(join(tmpdir(), 'port-test-'))
  })

  after(() => rmSync(folder, { recursive: true }))

  function worktree(name: string) {
    const root = join(folder, name)
    mkdirSync(root)
    writeFileSync(join(root, '.git'), 'gitdir: elsewhere')
    return root
  }

  it('is 4174 in the main checkout', () => {
    const root = join(folder, 'main')
    mkdirSync(join(root, '.git'), { recursive: true })
    assert.equal(portOf(root), 4174)
  })

  it('differs between worktrees', () => {
    assert.notEqual(portOf(worktree('one')), portOf(worktree('two')))
  })

  it('stays the same for a worktree', () => {
    const root = worktree('same')
    assert.equal(portOf(root), portOf(root))
  })
})
