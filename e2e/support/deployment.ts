import { mkdtemp, rename, rm, symlink } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'vite'
import { BASE_PATH, DIST, HOST, serve } from '../../scripts/serve'

/** A server of its own that gets a new version of the app, while other tests use the usual one. */
export async function deployApp() {
  const folder = await mkdtemp(join(tmpdir(), 'deployment-'))
  const live = join(folder, 'live')
  await symlink(DIST, live)
  const server = await serve(live, 0)
  const { port } = server.address() as AddressInfo

  return {
    url: `http://${HOST}:${port}${BASE_PATH}`,

    /** Replaces all files at once with a build that has another title. */
    async update(title: string) {
      const outDir = join(folder, 'update')
      const changeTitle = (code: string, id: string) =>
        id.endsWith('/src/app/main.ts') ? code.replaceAll('Die Würfelmaus', title) : null
      await build({ logLevel: 'warn', build: { outDir }, plugins: [{ name: 'change-title', transform: changeTitle }] })
      await symlink(outDir, join(folder, 'next'))
      await rename(join(folder, 'next'), live)
    },

    async stop() {
      server.closeAllConnections()
      server.close()
      await rm(folder, { recursive: true })
    },
  }
}

export type Deployment = Awaited<ReturnType<typeof deployApp>>
