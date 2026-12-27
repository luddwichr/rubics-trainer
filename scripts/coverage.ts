// Runs the unit tests and the e2e tests at the same time, and reports which code of the app they reach together.
// Fails when a test fails or the coverage is below its minimum.
//
// Only the app in dist/ is measured, because the numbers have to say how well the tests protect it.
// The tests of the tools in scripts/ would hide a gap in the app behind a better average.

import { spawn } from 'node:child_process'
import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CoverageReport } from 'monocart-coverage-reports'
import type { CoverageSummary, V8CoverageEntry } from 'monocart-coverage-reports'

type Minimum = Record<'statements' | 'branches' | 'functions' | 'lines', number>

// Both lie a bit below the measured values, because some lines only run when the timing is right.
const MINIMUM: Minimum = { statements: 98, branches: 94, functions: 97, lines: 97 }
// One thinly tested file hardly moves the average, so each file has a minimum as well.
// butterfly.js holds the one for branches down, and speech.js the others.
const MINIMUM_PER_FILE: Minimum = { statements: 94, branches: 70, functions: 90, lines: 80 }

const ROOT = join(import.meta.dirname, '..')
const REPORT = join(ROOT, 'coverage')
// Outside of the report, which empties its folder
const RAW = join(ROOT, 'node_modules', '.cache', 'coverage')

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

/** The path of a measured file in the repository, whether Node or the browser loaded it */
function measuredPath(url: string): string | undefined {
  const file = /^(?:file:.*\/dist|http:.*\/rubics-trainer)\/(sw\.js|js\/.+\.js)(?:\?.*)?$/.exec(url)?.[1]
  return file && file !== 'js/clips.js' ? `dist/${file}` : undefined
}

function readEntries(file: string): V8CoverageEntry[] {
  const { result } = JSON.parse(readFileSync(join(RAW, file), 'utf8')) as { result: V8CoverageEntry[] }
  return result.flatMap((entry) => {
    const path = measuredPath(entry.url)
    if (!path) {
      return []
    }
    return { ...entry, url: pathToFileURL(join(ROOT, path)).href, source: readFileSync(join(ROOT, path), 'utf8') }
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
    all: { dir: 'dist', filter: (path) => !!measuredPath(pathToFileURL(path).href) },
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
const passed = await Promise.all([
  run('node', ['--test', 'tests/'], { NODE_V8_COVERAGE: RAW }),
  run('npx', ['playwright', 'test'], { E2E_COVERAGE: RAW }),
])
const tooLow = await report()
console.log(`All details: ${join(REPORT, 'index.html')}`)
for (const line of tooLow) {
  console.error(`Coverage too low. ${line}`)
}
process.exitCode = passed.every(Boolean) && !tooLow.length ? 0 : 1
