// Verify hook of Claude Code, wired up in .claude/settings.json.
// It formats, then runs `npm run test:all` once per state of the working tree.
// It runs when the main session stops, and for the `implementer` before it hands its report back.
// In auto mode a subagent delivers its report with the SubagentHandback tool.
// A SubagentStop hook fires only afterwards, so its failure would reach nobody.
// Outside auto mode SubagentStop is the gate.
// A failure blocks and hands the output back to the agent.
// The same failing tree does not block twice, so an agent that needs a decision of the user can still stop or report.
// Changes of Markdown files alone don't rerun a passed verify, because no check reads them and formatting runs before.
//
// The gate only runs after an agent changed files, not for the user's own edits while the session just answered.
// A PostToolUse hook sets a marker on Edit / Write.
// It also sets it on a Bash command that changed the tree since the user's prompt or the previous Bash command.
// A green verify clears the marker.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'

interface BackgroundTask {
  type?: string
  status?: string
  agent_type?: string
  command?: string
}

interface HookInput {
  hook_event_name?: string
  agent_type?: string
  tool_name?: string
  background_tasks?: BackgroundTask[]
}

interface VerifiedTree {
  tree: string
  ok: boolean
}

const ROOT = join(import.meta.dirname, '..')
const STATE_DIR = join(ROOT, 'node_modules', '.cache', 'verify-hook')
const VERIFIED_FILE = join(STATE_DIR, 'verified.json')
// Separate files, so that parallel hooks setting the marker don't overwrite each other
const EDITED_MARKER = join(STATE_DIR, 'edited')
const BASELINE_FILE = join(STATE_DIR, 'baseline')
const OUTPUT_LINES = 120

function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env): { ok: boolean; output: string } {
  const result = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', env: { ...env, NO_COLOR: '1' } })
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}` }
}

/** Hash of the working tree incl. untracked files, via a throwaway copy of the git index */
function treeHash(): string {
  const index = join(tmpdir(), `verify-hook-index-${process.pid}`)
  // `--git-path` also resolves in a linked worktree, where `.git` is a file
  const original = resolve(ROOT, run('git', ['rev-parse', '--git-path', 'index']).output.trim())
  // A new repository has no index until something is staged
  if (existsSync(original)) {
    copyFileSync(original, index)
  }
  const env = { ...process.env, GIT_INDEX_FILE: index }
  run('git', ['add', '-A'], env)
  const tree = run('git', ['write-tree'], env).output.trim()
  rmSync(index, { force: true })
  return tree
}

function readState(file: string): string | undefined {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return undefined
  }
}

function writeState(file: string, content: string): void {
  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(file, content)
}

function lastVerified(): VerifiedTree | undefined {
  const state = readState(VERIFIED_FILE)
  return state === undefined ? undefined : (JSON.parse(state) as VerifiedTree)
}

function remember(verified: VerifiedTree): void {
  writeState(VERIFIED_FILE, JSON.stringify(verified))
  writeState(BASELINE_FILE, verified.tree)
  if (verified.ok) {
    rmSync(EDITED_MARKER, { force: true })
  }
}

function markEdited(): void {
  writeState(EDITED_MARKER, '')
}

function isEdited(): boolean {
  return existsSync(EDITED_MARKER)
}

/** Takes the tree as it is now, incl. edits of the user, as the state the agent's next Bash command starts from */
function updateBaseline(): void {
  writeState(BASELINE_FILE, treeHash())
}

function markEditedByBash(): void {
  const tree = treeHash()
  if (tree !== readState(BASELINE_FILE)) {
    markEdited()
    writeState(BASELINE_FILE, tree)
  }
}

/** False when git can't diff the trees, e.g. the last one was garbage-collected */
function onlyMarkdownChanged(from: string, to: string): boolean {
  const diff = run('git', ['diff-tree', '-r', '--name-only', from, to])
  return (
    diff.ok &&
    diff.output
      .trim()
      .split('\n')
      .every((path) => path.endsWith('.md'))
  )
}

/** The `implementer` verifies its own work before it reports. */
function isImplementer(task: BackgroundTask): boolean {
  return task.type === 'subagent' && task.agent_type === 'implementer'
}

/** Tests fail until all recordings are there, and the end of the task wakes the session, which then stops again. */
function isRecording(task: BackgroundTask): boolean {
  return task.type === 'shell' && /\bnpm run tts\b/.test(task.command ?? '')
}

/**
 * The main session stops while a background task may still be changing files.
 * Tasks that change no files must not skip the gate, like `npm run serve` or a read-only subagent.
 */
function isChangeRunning(input: HookInput): boolean {
  return (
    input.hook_event_name === 'Stop' &&
    !!input.background_tasks?.some((task) => task.status === 'running' && (isImplementer(task) || isRecording(task)))
  )
}

/** Playwright sets FORCE_COLOR for its workers, so each worker warns about NO_COLOR. */
function isColorWarning(line: string): boolean {
  return line.includes("Warning: The 'NO_COLOR' env is ignored") || line.startsWith('(Use `node --trace-warnings')
}

function tail(text: string): string {
  return text
    .trimEnd()
    .split('\n')
    .filter((line) => !isColorWarning(line))
    .slice(-OUTPUT_LINES)
    .join('\n')
}

/**
 * Stop / SubagentStop block the stop.
 * PreToolUse denies the tool call, which is the report of a background subagent.
 */
function block(input: HookInput, output: string, duration: string): void {
  const reason = `npm run test:all failed after ${duration} (verify hook). Fix it; if the fix needs a decision of the user, report it instead.\n\n${tail(output)}`
  if (input.hook_event_name === 'PreToolUse') {
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: reason,
        },
      }),
    )
  } else {
    console.log(JSON.stringify({ decision: 'block', reason }))
  }
}

/** Only the `implementer` edits, so the reports of read-only subagents need no verify */
function isReportOfReadOnlyAgent(input: HookInput): boolean {
  return input.hook_event_name === 'PreToolUse' && input.agent_type !== 'implementer'
}

function verifyTree(input: HookInput): void {
  run('npm', ['run', 'format'])
  const tree = treeHash()
  const last = lastVerified()
  if (last?.tree === tree) {
    remember(last)
    if (!last.ok) {
      const systemMessage = `npm run test:all failed for this state of the files earlier and was not run again. For a new run, delete ${relative(ROOT, VERIFIED_FILE)}.`
      console.log(JSON.stringify({ systemMessage }))
    }
  } else if (last?.ok && onlyMarkdownChanged(last.tree, tree)) {
    remember({ tree, ok: true })
  } else {
    const start = performance.now()
    const verify = run('npm', ['run', 'test:all'])
    const duration = `${Math.round((performance.now() - start) / 1000)} s`
    remember({ tree, ok: verify.ok })
    if (verify.ok) {
      console.log(JSON.stringify({ systemMessage: `npm run test:all passed in ${duration} (verify hook).` }))
    } else {
      block(input, verify.output, duration)
    }
  }
}

function isGate(input: HookInput): boolean {
  return !isChangeRunning(input) && !isReportOfReadOnlyAgent(input) && isEdited()
}

const input = JSON.parse(readFileSync(0, 'utf8')) as HookInput
if (input.hook_event_name === 'UserPromptSubmit') {
  updateBaseline()
} else if (input.hook_event_name === 'PostToolUse') {
  if (input.tool_name === 'Bash') {
    markEditedByBash()
  } else {
    markEdited()
  }
} else if (isGate(input)) {
  verifyTree(input)
}
