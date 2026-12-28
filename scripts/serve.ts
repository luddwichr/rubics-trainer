import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { PORT } from './port.ts'

/** The build that GitHub Pages deploys, or the one that scripts/coverage.ts measures */
export const DIST = resolve(import.meta.dirname, '..', process.env['DIST'] ?? 'dist')
// Loopback only, so the server is not reachable from other machines on the network
export const HOST = '127.0.0.1'
// The app is served from a sub-path, as GitHub Pages serves a project, so a path that only works at the root fails.
// vite.config.ts uses the same path.
export const BASE_PATH = '/rubics-trainer/'

// Files are served by extension.
// Anything else, or anything outside the folder, gets a 404.
const TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json'],
  ['.svg', 'image/svg+xml'],
  ['.mp3', 'audio/mpeg'],
  ['.png', 'image/png'],
  ['.woff2', 'font/woff2'],
  ['.txt', 'text/plain; charset=utf-8'],
])

/** Port 0 takes any free port. */
export function serve(root: string, port: number): Promise<Server> {
  const server = createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?', 1)[0]!
    if (path === '/') {
      return void res.writeHead(302, { location: BASE_PATH }).end()
    }
    const file = path.startsWith(BASE_PATH) && resolve(root, path.slice(BASE_PATH.length) || 'index.html')
    const type = file && file.startsWith(root + sep) && TYPES.get(extname(file))
    if (!file || !type) {
      return void res.writeHead(404).end('Not found')
    }
    try {
      const content = await readFile(file)
      res.writeHead(200, { 'content-type': type }).end(content)
    } catch {
      res.writeHead(404).end('Not found')
    }
  })
  const { promise, resolve: started, reject } = Promise.withResolvers<Server>()
  server.once('error', reject)
  server.listen(port, HOST, () => started(server))
  return promise
}

if (import.meta.main) {
  await serve(DIST, PORT)
  console.log(`Serving ${DIST} on http://${HOST}:${PORT}${BASE_PATH}`)
}
