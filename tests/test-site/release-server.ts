import { createHash } from 'node:crypto'
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { ReleaseManifest } from '@core/domain/releases'

export type ReleaseScenario = 'available' | 'none' | 'limited' | 'bad-manifest' | 'foreign' | 'bad-download' | 'drop-first-connection'

/** Local GitHub-shaped fixtures, not a backend or a public fake release. */
export async function startReleaseServer(manifest: ReleaseManifest, zip: string | Buffer, scenario: ReleaseScenario = 'available') {
  let mode = scenario
  const calls: { path: string; cookie: string | null }[] = []
  const bytes = Buffer.from(JSON.stringify(manifest))
  const base = `https://github.com/ppaz0cush/ZEBrowser/releases/download/v${manifest.version}`
  const manifestName = `ZE-Browser-${manifest.version}-release.json`
  const release = () => ({
    tag_name: `v${manifest.version}`,
    draft: false,
    prerelease: false,
    html_url: `https://github.com/ppaz0cush/ZEBrowser/releases/tag/v${manifest.version}`,
    assets: [
      {
        name: manifest.asset.name,
        size: manifest.asset.size,
        digest: `sha256:${manifest.asset.sha256}`,
        browser_download_url: mode === 'foreign' ? 'https://example.invalid/update.zip' : `${base}/${manifest.asset.name}`,
      },
      {
        name: manifestName,
        size: bytes.length,
        digest: `sha256:${mode === 'bad-manifest' ? '0'.repeat(64) : createHash('sha256').update(bytes).digest('hex')}`,
        browser_download_url: `${base}/${manifestName}`,
      },
    ],
  })
  let dropped = false
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname
    calls.push({ path, cookie: request.headers.cookie ?? null })
    // A transient network failure: the very first connection is reset without any response.
    if (mode === 'drop-first-connection' && !dropped) {
      dropped = true
      request.socket.destroy()
      return
    }
    if (path === '/repos/ppaz0cush/ZEBrowser/releases/latest') {
      response.statusCode = mode === 'none' ? 404 : mode === 'limited' ? 429 : 200
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify(mode === 'none' || mode === 'limited' ? { message: 'Fixture response' } : release()))
    } else if (path.endsWith(`/${manifestName}`)) {
      response.setHeader('Content-Type', 'application/json')
      response.end(bytes)
    } else if (path.endsWith(`/${manifest.asset.name}`)) {
      response.setHeader('Content-Type', 'application/zip')
      if (mode === 'bad-download') response.end(Buffer.from('incorrect bytes'))
      else if (typeof zip === 'string') {
        response.setHeader('Content-Length', statSync(zip).size)
        createReadStream(zip).pipe(response)
      } else response.end(zip)
    } else {
      response.statusCode = 404
      response.end()
    }
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  return {
    origin: `http://127.0.0.1:${port}`,
    calls,
    setScenario: (value: ReleaseScenario) => {
      mode = value
    },
    close: () =>
      new Promise<void>((done) => {
        server.closeAllConnections()
        server.close(() => done())
      }),
  }
}
