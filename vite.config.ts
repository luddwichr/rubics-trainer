import { createHash } from 'node:crypto'
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import type { BuildOptions, Plugin } from 'vite'
import { PORT } from './scripts/port.ts'
import { BASE_PATH } from './scripts/serve.ts'

// The dev server adds inline styles, which the CSP blocks.
function removeCspInDevelopment(): Plugin {
  return {
    name: 'remove-csp-in-development',
    apply: 'serve',
    transformIndexHtml: (html) => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>/, ''),
  }
}

/** Tells src/sw.js which files the build has, and gives each different build its own version. */
function completeServiceWorker(): Plugin {
  const worker = join(import.meta.dirname, 'src', 'sw.js')
  return {
    name: 'complete-service-worker',
    apply: 'build',
    // The files of public/ and index.html are only complete after the build is written.
    writeBundle({ dir }) {
      const folder = dir!
      const source = readFileSync(worker, 'utf8')
      const files = globSync('**/*.*', { cwd: folder, exclude: ['audio', 'OFL.txt'] }).toSorted()
      const hash = createHash('sha256').update(source)
      for (const file of files) {
        hash.update(file).update(readFileSync(join(folder, file)))
      }
      const version = hash.digest('hex').slice(0, 16)
      // The worker stores the page under the address of its folder.
      const stored = files.filter((file) => file !== 'index.html')
      const page = createHash('sha256').update(readFileSync(join(folder, 'index.html')))
      const values = { VERSION: version, FILES: stored, PAGE_INTEGRITY: `sha256-${page.digest('base64')}` }
      const lines = Object.entries(values).map(([name, value]) => `const ${name} = ${JSON.stringify(value)}\n`)
      writeFileSync(join(folder, 'sw.js'), lines.join('') + source)
    },
  }
}

// For scripts/coverage.ts, which combines the results with those of the unit tests.
// That only works when the bundler leaves the code as it is, even the curly braces.
const MEASURABLE: BuildOptions = {
  sourcemap: 'inline',
  rolldownOptions: { treeshake: false, output: { minify: false } },
}

// The view "Über die App" shows both.
// The workflow sets GITHUB_SHA, so builds on other machines have no commit.
const VERSION_INFO = {
  'import.meta.env.COMMIT': JSON.stringify(process.env['GITHUB_SHA']?.slice(0, 7) ?? 'lokal'),
  'import.meta.env.BUILD_TIME': JSON.stringify(new Date().toISOString()),
}

export default defineConfig(({ mode }) => ({
  root: 'src',
  publicDir: '../public',
  // GitHub Pages serves the app from this sub-path, so a path that only works at the root also fails in development.
  base: BASE_PATH,
  define: VERSION_INFO,
  // Not the port of scripts/serve.ts, because the service worker of a build would answer there.
  server: { port: PORT + 1, strictPort: true },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // The CSP blocks the data: URLs that Vite makes from small images.
    assetsInlineLimit: 0,
    // There is only one bundle, so nothing needs preloading.
    modulePreload: false,
    ...(mode === 'coverage' && MEASURABLE),
  },
  plugins: [removeCspInDevelopment(), completeServiceWorker()],
}))
