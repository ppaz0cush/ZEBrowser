import { net } from 'electron'
import { RELEASE_REPOSITORY } from '@core/domain/releases'

export class UpdateError extends Error {}
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${RELEASE_REPOSITORY}/releases/latest`
const CDN_HOSTS = new Set([
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com',
  'github-releases.githubusercontent.com',
])

/** Fixed GitHub endpoint and HTTPS redirect policy; test routing never changes metadata validation. */
export class GitHubUpdateSource {
  private readonly testOrigin: string | null

  constructor(testServer?: string) {
    if (testServer) {
      const url = new URL(testServer)
      if (
        !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
        url.protocol !== 'http:' ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      ) {
        throw new UpdateError('The update test server must be a loopback HTTP origin.')
      }
      this.testOrigin = url.origin
    } else this.testOrigin = null
  }

  async request(address: string, signal: AbortSignal): Promise<Response> {
    let logical = new URL(address)
    for (let hop = 0; hop < 6; hop += 1) {
      if (!this.allowed(logical)) throw new UpdateError('GitHub redirected the update to an untrusted source.')
      const actual = this.testOrigin ? `${this.testOrigin}${logical.pathname}${logical.search}` : logical.toString()
      const response = await net.fetch(actual, {
        signal,
        redirect: 'manual',
        credentials: 'omit',
        headers: {
          'User-Agent': 'ZE-Browser',
          Accept: logical.hostname === 'api.github.com' ? 'application/vnd.github+json' : 'application/octet-stream',
        },
      })
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get('location')
        await response.body?.cancel()
        if (!next) throw new UpdateError('GitHub returned an invalid update redirect.')
        logical = new URL(next, logical)
        continue
      }
      return response
    }
    throw new UpdateError('The update download redirected too many times.')
  }

  private allowed(url: URL): boolean {
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return false
    if (url.hostname === 'api.github.com') return url.toString() === LATEST_RELEASE_URL
    if (url.hostname === 'github.com') return url.pathname.startsWith(`/${RELEASE_REPOSITORY}/releases/download/`)
    return CDN_HOSTS.has(url.hostname)
  }
}
