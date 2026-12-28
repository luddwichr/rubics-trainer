// Runs the unit tests and the e2e tests at the same time, and reports which code of the app they reach together.
// Fails when a test fails or the coverage is below its minimum.
//
// Only the app in src/ is measured, because the numbers have to say how well the tests protect it.
// The tests of the tools in scripts/ would hide a gap in the app behind a better average.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CoverageReport } from 'monocart-coverage-reports'
import type { CoverageSummary, V8CoverageEntry } from 'monocart-coverage-reports'
import { PORT } from './port.ts'
import { BASE_PATH } from './serve.ts'

type Minimum = Record<'statements' | 'branches' | 'functions' | 'lines', number>

// Both lie a bit below the measured values, because some lines only run when the timing is right.
const MINIMUM: Minimum = { statements: 98, branches: 94, functions: 97, lines: 97 }
// One thinly tested file hardly moves the average, so each file has a minimum as well.
// butterfly.ts holds the one for branches down, and speech.ts the others.
const MINIMUM_PER_FILE: Minimum = { statements: 94, branches: 70, functions: 90, lines: 80 }

const ROOT = join(import.meta.dirname, '..')
const REPORT = join(ROOT, 'coverage')
// Outside of the report, which empties its folder
const RAW = join(ROOT, 'node_modules', '.cache', 'coverage')
// The build of the mode "coverage" in vite.config.ts
const BUILD = join(ROOT, 'node_modules', '.cache', 'coverage-build')

/** Runs a command that writes its coverage to RAW, and returns whether it succeeded. */
function run(command: string, args: string[], env: NodeJS.ProcessEnv): Promise<boolean> {
  const { promise, resolve } = Promise.withResolvers<boolean>()
  let output = ''
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env, ...env } })
  child.stdout.on('data', (data) => (output += data))
  child.stderr.on('data', (data) => (output += data))
  child.on('close', (code) => {
    console.log(output)
    resolve(code === 0)
  })
  return promise
}

/** The clips are only data, and the others that are left out only have types. */
function isMeasured(path: string): boolean {
  return /(?:^|\/)src\/(?:sw|app\/.+)\.ts$/.test(path) && !/\/(?:clips|view|env\.d)\.ts$/.test(path)
}

/** The file that ran, whether Node loaded it from src/ or the browser from the build */
function loadedFile(url: string): string | undefined {
  const { protocol, pathname } = new URL(url)
  if (protocol === 'file:') {
    const file = fileURLToPath(`file://${pathname}`)
    return isMeasured(file) ? file : undefined
  }
  return pathname.startsWith(BASE_PATH) && pathname.endsWith('.js')
    ? join(BUILD, pathname.slice(BASE_PATH.length))
    : undefined
}

/** The code that ran, because Node replaces the types with spaces */
function sourceOf(path: string): string {
  const source = readFileSync(path, 'utf8')
  return path.endsWith('.ts') ? stripTypeScriptTypes(source) : source
}

function readEntries(file: string): V8CoverageEntry[] {
  const { result } = JSON.parse(readFileSync(join(RAW, file), 'utf8')) as { result: V8CoverageEntry[] }
  return result.flatMap((entry) => {
    const path = URL.canParse(entry.url) && loadedFile(entry.url)
    // e2e/support/deployment.ts also deploys another build, which is gone by now.
    return path && existsSync(path) ? { ...entry, url: pathToFileURL(path).href, source: sourceOf(path) } : []
  })
}

function findTooLow(name: string, summary: CoverageSummary, minimum: Minimum): string[] {
  return (
    (Object.keys(minimum) as (keyof Minimum)[])
      // A file without any branch has no number for them.
      .filter((metric) => summary[metric].pct !== '' && summary[metric].pct < minimum[metric])
      .map((metric) => `${name}: ${summary[metric].pct} % of the ${metric}, the minimum is ${minimum[metric]} %`)
  )
}

async function report(): Promise<string[]> {
  const coverage = new CoverageReport({
    name: 'Die Würfelmaus',
    logging: 'error',
    outputDir: REPORT,
    baseDir: ROOT,
    reports: ['v8', ['console-details', { metrics: Object.keys(MINIMUM) as (keyof Minimum)[] }]],
    sourceFilter: isMeasured,
    // The source map of the build names the files relative to the bundle.
    sourcePath: (path) => path.replace(/^.*?(?=src\/)/, ''),
    all: { dir: 'src', filter: isMeasured },
  })
  await coverage.add(readdirSync(RAW).flatMap(readEntries))
  const results = await coverage.generate()
  if (!results) {
    throw new Error('No coverage was measured')
  }
  return [
    ...findTooLow('All files', results.summary, MINIMUM),
    ...results.files.flatMap((file) => findTooLow(file.sourcePath, file.summary, MINIMUM_PER_FILE)),
  ]
}

rmSync(RAW, { recursive: true, force: true })
execFileSync('npm', ['run', 'build', '--', '--mode', 'coverage', '--outDir', BUILD], {
  cwd: ROOT,
  stdio: 'inherit',
})
const passed = await Promise.all([
  run('node', ['--test', 'tests/'], { NODE_V8_COVERAGE: RAW }),
  run('npx', ['playwright', 'test'], {
    E2E_COVERAGE: RAW,
    DIST: BUILD,
    // A server that already runs on the usual port has the other build.
    PORT: String(PORT + 2),
  }),
])
const tooLow = await report()
console.log(`All details: ${join(REPORT, 'index.html')}`)
for (const line of tooLow) {
  console.error(`Coverage too low. ${line}`)
}
process.exitCode = passed.every(Boolean) && !tooLow.length ? 0 : 1
