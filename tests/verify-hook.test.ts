import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { handleHook } from '../scripts/verify-hook.ts'
import type { HookInput } from '../scripts/verify-hook.ts'

// Stands in for npm, because the real one starts slowly.
// It counts the runs of the checks, which fail while app.js contains "broken".
const NPM = `#!/bin/sh
[ "$*" = 'run test:all' ] || exit 0
printf . >> node_modules/runs
if grep -q broken app.js; then
  echo 'app.js is broken'
  cat app.js
  exit 1
fi
`

const STOP = { hook_event_name: 'Stop' }
const REPORT = { hook_event_name: 'PreToolUse', tool_name: 'SubagentHandback', agent_type: 'implementer' }

describe('verify hook', () => {
  const path = process.env['PATH']
  let folder: string
  let template: string
  let main: string

  before(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'verify-hook-test-')))
    template = join(folder, 'template')
    mkdirSync(join(template, 'node_modules'), { recursive: true })
    mkdirSync(join(folder, 'bin'))
    writeFileSync(join(folder, 'bin', 'npm'), NPM, { mode: 0o755 })
    process.env['PATH'] = `${join(folder, 'bin')}:${path}`
    writeFileSync(join(template, '.gitignore'), 'node_modules/\n')
    writeFileSync(join(template, 'app.js'), '')
    git(template, 'init', '-q')
    git(template, 'add', '-A')
    const author = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com']
    git(template, ...author, 'commit', '-q', '--no-gpg-sign', '-m', 'Start')
  })

  beforeEach(() => {
    main = join(folder, 'main')
    cpSync(template, main, { recursive: true })
  })

  afterEach(() => rmSync(main, { recursive: true }))

  after(() => {
    process.env['PATH'] = path
    rmSync(folder, { recursive: true })
  })

  function git(cwd: string, ...args: string[]) {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
  }

  /** Calls the hook of the main checkout and returns its answer to Claude Code */
  function hook(input: HookInput) {
    return handleHook({ cwd: main, ...input }, main)!
  }

  function change(file: string, content: string) {
    writeFileSync(join(main, file), content)
  }

  function agentEdits(file: string, content: string) {
    change(file, content)
    hook({ hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: { file_path: join(main, file) } })
  }

  function read(file: string) {
    return existsSync(file) ? readFileSync(file, 'utf8') : ''
  }

  function runs() {
    return read(join(main, 'node_modules', 'runs')).length
  }

  function stateFile(root: string, name: string) {
    return join(root, 'node_modules', '.cache', 'verify-hook', name)
  }

  function notifications() {
    return read(stateFile(main, 'notifications'))
  }

  it('reads its input from Claude Code and prints the answer', () => {
    const file = join(main, 'verify-hook.ts')
    copyFileSync(join(import.meta.dirname, '..', 'scripts', 'verify-hook.ts'), file)
    const input = JSON.stringify({ ...STOP, cwd: main })
    const result = spawnSync('node', [file], { cwd: main, encoding: 'utf8', input })
    assert.deepEqual(JSON.parse(result.stdout), {})
    assert.equal(notifications(), 'Claude is done and waits for you\n')
  })

  describe('start of the checks', () => {
    it('runs them after an edit of an agent', () => {
      agentEdits('app.js', 'good')
      assert.match(hook(STOP).systemMessage!, /passed/)
      assert.equal(runs(), 1)
    })

    it('runs them after a command of an agent changed a file', () => {
      hook({ hook_event_name: 'UserPromptSubmit' })
      change('app.js', 'good')
      hook({ hook_event_name: 'PostToolUse', tool_name: 'Bash' })
      hook(STOP)
      assert.equal(runs(), 1)
    })

    it('skips them when only the user changed files', () => {
      change('app.js', 'good')
      hook({ hook_event_name: 'UserPromptSubmit' })
      hook({ hook_event_name: 'PostToolUse', tool_name: 'Bash' })
      assert.deepEqual(hook(STOP), {})
      assert.equal(runs(), 0)
    })
  })

  describe('repeated checks', () => {
    it('does not check the same files again after a success', () => {
      agentEdits('app.js', 'good')
      hook(STOP)
      agentEdits('app.js', 'good')
      hook(STOP)
      assert.equal(runs(), 1)
    })

    it('does not check again when only Markdown changed', () => {
      agentEdits('app.js', 'good')
      hook(STOP)
      agentEdits('notes.md', 'New')
      hook(STOP)
      assert.equal(runs(), 1)
    })

    it('does not block twice for the same failure', () => {
      agentEdits('app.js', 'broken')
      hook(STOP)
      const second = hook(STOP)
      assert.equal(second.decision, undefined)
      assert.match(second.systemMessage!, /failed .* earlier/)
      assert.equal(runs(), 1)
    })

    it('checks again after a change that follows a failure', () => {
      agentEdits('app.js', 'broken')
      hook(STOP)
      agentEdits('app.js', 'fixed')
      assert.match(hook(STOP).systemMessage!, /passed/)
      assert.equal(runs(), 2)
    })
  })

  describe('failure', () => {
    beforeEach(() => agentEdits('app.js', 'broken'))

    it('blocks the stop and hands the output back', () => {
      const answer = hook(STOP)
      assert.equal(answer.decision, 'block')
      assert.match(answer.reason!, /app\.js is broken/)
    })

    it('names all failed tests before the end of the output, without the passed ones', () => {
      const details = Array.from({ length: 200 }, (_, i) => `detail ${i}`)
      const output = [
        '▶ broken group',
        '  ✔ good unit test (0.5ms)',
        '  ✖ bad unit test (1.25ms)',
        '✖ failing tests:',
        '✖ bad unit test (1.25ms)',
        '  1) [chromium] › e2e/a.spec.ts:4:1 › bad journey ─────',
        ...details,
      ]
      agentEdits('app.js', output.join('\n'))
      const reason = hook(STOP).reason!
      const names = 'Failed tests:\n- bad unit test\n- [chromium] › e2e/a.spec.ts:4:1 › bad journey\n\ndetail 80\n'
      assert.ok(reason.includes(names), reason)
      assert.ok(reason.endsWith('detail 199'))
      assert.doesNotMatch(reason, /good unit test|broken group/)
    })

    it('refuses the report of an implementer', () => {
      const answer = hook(REPORT).hookSpecificOutput!
      assert.equal(answer.permissionDecision, 'deny')
      assert.match(answer.permissionDecisionReason, /app\.js is broken/)
    })

    it('lets the report of a read-only agent through', () => {
      assert.deepEqual(hook({ ...REPORT, agent_type: 'reviewer' }), {})
      assert.equal(runs(), 0)
    })
  })

  describe('background tasks', () => {
    const tasks = [
      { name: 'waits for an implementer', task: { type: 'subagent', agent_type: 'implementer' }, expected: 0 },
      { name: 'waits for recordings', task: { type: 'shell', command: 'npm run tts' }, expected: 0 },
      { name: 'does not wait for a reviewer', task: { type: 'subagent', agent_type: 'reviewer' }, expected: 1 },
      { name: 'does not wait for the server', task: { type: 'shell', command: 'npm run serve' }, expected: 1 },
    ]

    for (const { name, task, expected } of tasks) {
      it(name, () => {
        agentEdits('app.js', 'good')
        hook({ ...STOP, background_tasks: [{ ...task, status: 'running' }] })
        assert.equal(runs(), expected)
      })
    }
  })

  describe('notifications', () => {
    it('tells that Claude is done', () => {
      hook(STOP)
      assert.equal(notifications(), 'Claude is done and waits for you\n')
    })

    it('stays quiet when a failure sends Claude back to work', () => {
      agentEdits('app.js', 'broken')
      hook(STOP)
      assert.equal(notifications(), '')
    })

    it('stays quiet while a subagent works', () => {
      hook({ ...STOP, background_tasks: [{ type: 'subagent', agent_type: 'reviewer', status: 'running' }] })
      assert.equal(notifications(), '')
    })

    it('tells that Claude has a question', () => {
      hook({ hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' })
      assert.equal(notifications(), 'Claude has a question\n')
    })

    it('tells that Claude stopped with an error', () => {
      hook({ hook_event_name: 'StopFailure' })
      assert.equal(notifications(), 'Claude stopped with an error\n')
    })

    it('puts a message with several lines into one', () => {
      hook({ hook_event_name: 'Notification', message: 'Claude needs\nyour permission' })
      assert.equal(notifications(), 'Claude needs your permission\n')
    })
  })

  describe('with a worktree', () => {
    let worktree: string

    beforeEach(() => {
      worktree = join(main, '.claude', 'worktrees', 'one')
      appendFileSync(join(main, '.git', 'info', 'exclude'), '.claude/worktrees/\n')
      git(main, 'worktree', 'add', '-q', '--detach', worktree)
      mkdirSync(join(worktree, 'node_modules'))
    })

    function editedCheckouts() {
      return [main, worktree].filter((root) => existsSync(stateFile(root, 'edited')))
    }

    it('notices what a command changed in the worktree', () => {
      writeFileSync(join(worktree, 'app.js'), 'good')
      hook({ hook_event_name: 'PostToolUse', tool_name: 'Bash', cwd: worktree })
      assert.deepEqual(editedCheckouts(), [worktree])
    })

    it('ignores a first command that changed nothing in the worktree', () => {
      hook({ hook_event_name: 'PostToolUse', tool_name: 'Bash', cwd: worktree })
      assert.deepEqual(editedCheckouts(), [])
    })

    it('assigns an edit to the checkout of the file, wherever the agent is', () => {
      const file_path = join(main, 'app.js')
      hook({ hook_event_name: 'PostToolUse', tool_name: 'Edit', cwd: worktree, tool_input: { file_path } })
      assert.deepEqual(editedCheckouts(), [main])
    })

    it('checks the files of the worktree', () => {
      const file_path = join(worktree, 'app.js')
      writeFileSync(file_path, 'broken')
      hook({ hook_event_name: 'PostToolUse', tool_name: 'Edit', cwd: worktree, tool_input: { file_path } })
      assert.equal(hook({ ...STOP, cwd: worktree }).decision, 'block')
      assert.equal(runs(), 0)
    })

    it('writes notifications of the worktree to the main checkout', () => {
      hook({ hook_event_name: 'Notification', message: 'Hello', cwd: worktree })
      assert.equal(notifications(), 'Hello\n')
    })
  })
})
