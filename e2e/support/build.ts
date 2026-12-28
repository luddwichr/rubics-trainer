import { execFileSync } from 'node:child_process'

/** Builds the app before the tests. scripts/coverage.ts brings a build of its own. */
export default function build() {
  if (!process.env['DIST']) {
    execFileSync('npm', ['run', 'build'], { stdio: 'inherit' })
  }
}
