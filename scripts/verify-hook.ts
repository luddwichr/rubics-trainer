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
//
// It checks the worktree that the agent works in, and each worktree has its own state.
//
// The hook also shows a notification of the operating system when Claude waits for the user.
// All hooks of an event run in parallel, so only this one knows when the verify is over and whether it blocked.
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'

interface BackgroundTask {
  type?: string
  status?: string
  agent_type?: string
  command?: string
}

export interface HookInput {
  hook_event_name?: string
  cwd?: string
  agent_type?: string
  tool_name?: string
  tool_input?: { file_path?: string }
  message?: string
  background_tasks?: BackgroundTask[]
}

/** What the hook hands to Claude Code as JSON */
interface HookOutput {
  systemMessage?: string
  decision?: 'block'
  reason?: string
  hookSpecificOutput?: {
    hookEventName: 'PreToolUse'
    permissionDecision: 'deny'
    permissionDecisionReason: string
  }
}

interface Checkout {
  root: string
  /** The `.git` folder that all worktrees of a repository share */
  gitDir: string
}

interface VerifiedTree {
  tree: string
  ok: boolean
}

const OUTPUT_LINES = 120

// The checkout that the current hook call is about, set by handleHook
let checkout: Checkout

function stateDir(root: string): string {
  return join(root, 'node_modules', '.cache', 'verify-hook')
}

function verifiedFile(): string {
  return join(stateDir(checkout.root), 'verified.json')
}

/** A separate file, so that parallel hooks setting the marker don't overwrite the other state */
function editedMarker(): string {
  return join(stateDir(checkout.root), 'edited')
}

function baselineFile(): string {
  return join(stateDir(checkout.root), 'baseline')
}

function checkoutAt(cwd: string): Checkout | undefined {
  const args = ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir']
  const [root, gitDir] = spawnSync('git', args, { cwd, encoding: 'utf8' }).stdout?.trim().split('\n') ?? []
  return root && gitDir ? { root, gitDir } : undefined
}

/**
 * CLAUDE_PROJECT_DIR and thus this script stay in the main checkout when an agent enters a worktree.
 * Only `cwd` follows, but it also follows each `cd`, so an edited file says better which checkout changed.
 * Both can be outside this repository.
 */
function currentCheckout(input: HookInput, projectFolder: string): Checkout {
  const own = checkoutAt(projectFolder)
  if (!own) {
    throw new Error('The verify hook needs a git repository')
  }
  const file = input.tool_input?.file_path
  const folders = [file && dirname(file), input.cwd].filter((folder) => !!folder)
  return folders.map((folder) => checkoutAt(folder!)).find((current) => current?.gitDir === own.gitDir) ?? own
}

function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env): { ok: boolean; output: string } {
  const result = spawnSync(command, args, { cwd: checkout.root, encoding: 'utf8', env: { ...env, NO_COLOR: '1' } })
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}` }
}

/** Hash of the working tree incl. untracked files, via a throwaway copy of the git index */
function treeHash(): string {
  const index = join(tmpdir(), `verify-hook-index-${process.pid}`)
  // `--git-path` also resolves in a linked worktree, where `.git` is a file
  const original = resolve(checkout.root, run('git', ['rev-parse', '--git-path', 'index']).output.trim())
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
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}

function lastVerified(): VerifiedTree | undefined {
  const state = readState(verifiedFile())
  return state === undefined ? undefined : (JSON.parse(state) as VerifiedTree)
}

function remember(verified: VerifiedTree): void {
  writeState(verifiedFile(), JSON.stringify(verified))
  writeState(baselineFile(), verified.tree)
  if (verified.ok) {
    rmSync(editedMarker(), { force: true })
  }
}

function markEdited(): void {
  writeState(editedMarker(), '')
}

function isEdited(): boolean {
  return existsSync(editedMarker())
}

/** Takes the tree as it is now, incl. edits of the user, as the state the agent's next Bash command starts from */
function updateBaseline(): void {
  writeState(baselineFile(), treeHash())
}

function markEditedByBash(): void {
  const tree = treeHash()
  // An agent that just entered a new worktree has no baseline there yet
  const baseline = readState(baselineFile()) ?? run('git', ['rev-parse', 'HEAD^{tree}']).output.trim()
  if (tree !== baseline) {
    markEdited()
    writeState(baselineFile(), tree)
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

/** Passed tests, and the headings of their groups */
function isPassedTest(line: string): boolean {
  return /^\s*[✔✓▶]/.test(line)
}

/** The unit tests mark a failure with ✖, and Playwright numbers it. Both name it more than once. */
function failedTests(lines: string[]): string[] {
  const names = lines
    .filter((line) => /^\s*(✖ (?!failing tests:)|\d+\) \[)/.test(line))
    .map((line) =>
      line
        .replace(/^\s*(✖|\d+\)) /, '')
        .replace(/ \([\d.]+ms\)$/, '')
        .replace(/[ ─]+$/, ''),
    )
  return [...new Set(names)]
}

/** All failed tests by name, because the details of many failures don't fit, then the end of the output */
function summary(output: string): string {
  const lines = output
    .trimEnd()
    .split('\n')
    .filter((line) => !isColorWarning(line) && !isPassedTest(line))
  const failed = failedTests(lines)
  const names = failed.length > 0 ? ['Failed tests:', ...failed.map((name) => `- ${name}`), ''] : []
  return [...names, ...lines.slice(-OUTPUT_LINES)].join('\n')
}

/**
 * Stop / SubagentStop block the stop.
 * PreToolUse denies the tool call, which is the report of a background subagent.
 */
function block(input: HookInput, output: string, duration: string): HookOutput {
  const reason = `npm run test:all failed after ${duration} (verify hook). Fix it; if the fix needs a decision of the user, report it instead.\n\n${summary(output)}`
  if (input.hook_event_name === 'PreToolUse') {
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    }
  }
  return { decision: 'block', reason }
}

/** Only the `implementer` edits, so the reports of read-only subagents need no verify */
function isReportOfReadOnlyAgent(input: HookInput): boolean {
  return input.hook_event_name === 'PreToolUse' && input.agent_type !== 'implementer'
}

function verifyTree(input: HookInput): HookOutput {
  run('npm', ['run', 'format'])
  const tree = treeHash()
  const last = lastVerified()
  if (last?.tree === tree) {
    remember(last)
    if (!last.ok) {
      return {
        systemMessage: `npm run test:all failed for this state of the files earlier and was not run again. For a new run, delete ${relative(checkout.root, verifiedFile())}.`,
      }
    }
    return {}
  }
  if (last?.ok && onlyMarkdownChanged(last.tree, tree)) {
    remember({ tree, ok: true })
    return {}
  }
  const start = performance.now()
  const verify = run('npm', ['run', 'test:all'])
  const duration = `${Math.round((performance.now() - start) / 1000)} s`
  remember({ tree, ok: verify.ok })
  return verify.ok
    ? { systemMessage: `npm run test:all passed in ${duration} (verify hook).` }
    : block(input, verify.output, duration)
}

function isGate(input: HookInput): boolean {
  return !isChangeRunning(input) && !isReportOfReadOnlyAgent(input) && isEdited()
}

function notify(text: string): void {
  // scripts/notify.sh on the host shows each new line, and only watches the main checkout
  const folder = stateDir(dirname(checkout.gitDir))
  mkdirSync(folder, { recursive: true })
  appendFileSync(join(folder, 'notifications'), `${text.replaceAll(/\s+/g, ' ')}\n`)
}

/** These tasks wake the session when they end, so the user is not needed yet. */
function isAgentWorking(input: HookInput): boolean {
  return !!input.background_tasks?.some(
    (task) => task.status === 'running' && (task.type === 'subagent' || isRecording(task)),
  )
}

function stop(input: HookInput): HookOutput {
  const output = isGate(input) ? verifyTree(input) : {}
  if (output.decision !== 'block' && !isAgentWorking(input)) {
    notify('Claude is done and waits for you')
  }
  return output
}

function respond(input: HookInput): HookOutput {
  switch (input.hook_event_name) {
    case 'Stop':
      return stop(input)
    case 'StopFailure':
      notify('Claude stopped with an error')
      return {}
    case 'Notification':
      notify(input.message ?? 'Claude needs your permission')
      return {}
    default:
      if (input.tool_name === 'AskUserQuestion' || input.tool_name === 'ExitPlanMode') {
        notify('Claude has a question')
        return {}
      }
      return isGate(input) ? verifyTree(input) : {}
  }
}

/** Returns the answer to Claude Code, or nothing when the hook only keeps track of changes */
export function handleHook(input: HookInput, projectFolder: string): HookOutput | undefined {
  checkout = currentCheckout(input, projectFolder)
  if (input.hook_event_name === 'UserPromptSubmit') {
    return void updateBaseline()
  }
  if (input.hook_event_name === 'PostToolUse') {
    return void (input.tool_name === 'Bash' ? markEditedByBash() : markEdited())
  }
  return respond(input)
}

if (import.meta.main) {
  const output = handleHook(JSON.parse(readFileSync(0, 'utf8')) as HookInput, import.meta.dirname)
  if (output) {
    console.log(JSON.stringify(output))
  }
}
