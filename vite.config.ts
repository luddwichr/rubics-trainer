import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { defineConfig, transformWithOxc } from 'vite'
import type { BuildOptions, Plugin } from 'vite'
import { DEV_PORT } from './scripts/port.ts'
import { BASE_PATH } from './scripts/serve.ts'

// The dev server adds inline styles, which the CSP blocks.
function removeCspInDevelopment(): Plugin {
  return {
    name: 'remove-csp-in-development',
    apply: 'serve',
    transformIndexHtml: (html) => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>/, ''),
  }
}

/** Compiles src/sw.ts, tells it which files the build has, and gives each different build its own version. */
function completeServiceWorker(): Plugin {
  const worker = join(import.meta.dirname, 'src', 'sw.ts')
  return {
    name: 'complete-service-worker',
    apply: 'build',
    // The files of public/ and index.html are only complete after the build is written.
    async writeBundle({ dir }) {
      const folder = dir!
      const { code } = await transformWithOxc(readFileSync(worker, 'utf8'), worker, { sourcemap: false })
      const files = globSync('**/*.*', { cwd: folder, exclude: ['audio', 'OFL.txt'] }).toSorted()
      const hash = createHash('sha256').update(code)
      for (const file of files) {
        hash.update(file).update(readFileSync(join(folder, file)))
      }
      const version = hash.digest('hex').slice(0, 16)
      // The worker stores the page under the address of its folder.
      const stored = files.filter((file) => file !== 'index.html')
      const page = createHash('sha256').update(readFileSync(join(folder, 'index.html')))
      const values = { VERSION: version, FILES: stored, PAGE_INTEGRITY: `sha256-${page.digest('base64')}` }
      const lines = Object.entries(values).map(([name, value]) => `const ${name} = ${JSON.stringify(value)}\n`)
      writeFileSync(join(folder, 'sw.js'), lines.join('') + code)
    },
  }
}

/**
 * Node replaces the types with spaces before it runs the unit tests.
 * scripts/coverage.ts only combines the results when the build is made from the same text.
 */
function stripTypesLikeNode(): Plugin {
  return {
    name: 'strip-types-like-node',
    load: {
      filter: { id: /\/src\/app\/.*\.ts$/ },
      handler: (id) => stripTypeScriptTypes(readFileSync(id, 'utf8')),
    },
  }
}

// For scripts/coverage.ts, which combines the results with those of the unit tests.
// That only works when the bundler leaves the code as it is, even the curly braces.
const MEASURABLE: BuildOptions = {
  sourcemap: 'inline',
  rolldownOptions: { treeshake: false, output: { minify: false } },
}

/**
 * The last commit that changed the app, and its time.
 * With the newest commit or the time of the build, every push would be a new version that users have to install.
 */
function lastChange() {
  const format = ['log', '-1', '--format=%H %cI', '--', 'src', 'public']
  const [commit, time] = execFileSync('git', format, { cwd: import.meta.dirname, encoding: 'utf8' })
    .trim()
    .split(' ')
  return { commit: commit!.slice(0, 7), time: time! }
}

// The view "Über die App" shows both.
// Builds outside of the workflow can hold uncommitted changes, so they name no commit.
const { commit, time } = process.env['GITHUB_SHA'] ? lastChange() : { commit: 'lokal', time: new Date().toISOString() }
const VERSION_INFO = {
  'import.meta.env.COMMIT': JSON.stringify(commit),
  'import.meta.env.BUILD_TIME': JSON.stringify(time),
}

export default defineConfig(({ mode }) => ({
  root: 'src',
  publicDir: '../public',
  // GitHub Pages serves the app from this sub-path, so a path that only works at the root also fails in development.
  base: BASE_PATH,
  define: VERSION_INFO,
  server: { port: DEV_PORT, strictPort: true },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // The CSP blocks the data: URLs that Vite makes from small images.
    assetsInlineLimit: 0,
    // There is only one bundle, so nothing needs preloading.
    modulePreload: false,
    ...(mode === 'coverage' && MEASURABLE),
  },
  plugins: [removeCspInDevelopment(), completeServiceWorker(), mode === 'coverage' && stripTypesLikeNode()],
}))
