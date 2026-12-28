import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

/** Not dist/, because other builds would replace it while the tests run */
export const E2E_BUILD = join(import.meta.dirname, '..', '..', 'node_modules', '.cache', 'e2e-build')

/** Builds the app before the tests, unless DIST names a build that is already there. */
export default function build() {
  if (process.env['DIST'] === E2E_BUILD) {
    execFileSync('npm', ['run', 'build', '--', '--outDir', E2E_BUILD], { stdio: 'inherit' })
  }
}
