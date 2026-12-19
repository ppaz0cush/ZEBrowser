import { describe, expect, it } from 'vitest'
import {
  assertPublicationReady,
  compareVersions,
  parsePublishedRelease,
  releaseManifestSchema,
  validateReleaseManifest,
} from '@core/domain/releases'

const release = {
  tag_name: 'v0.2.1',
  draft: false,
  prerelease: false,
  html_url: 'https://github.com/ppaz0cush/ZEBrowser/releases/tag/v0.2.1',
  assets: [
    {
      name: 'ZE-Browser-0.2.1-portable-win-x64.zip',
      size: 100,
      digest: `sha256:${'a'.repeat(64)}`,
      browser_download_url: 'https://github.com/ppaz0cush/ZEBrowser/releases/download/v0.2.1/ZE-Browser-0.2.1-portable-win-x64.zip',
    },
    {
      name: 'ZE-Browser-0.2.1-release.json',
      size: 300,
      digest: `sha256:${'b'.repeat(64)}`,
      browser_download_url: 'https://github.com/ppaz0cush/ZEBrowser/releases/download/v0.2.1/ZE-Browser-0.2.1-release.json',
    },
  ],
}
const manifest = {
  format: 'ze-browser-release',
  formatVersion: 1,
  version: '0.2.1',
  platform: 'win32',
  architecture: 'x64',
  asset: { name: 'ZE-Browser-0.2.1-portable-win-x64.zip', size: 100, sha256: 'a'.repeat(64) },
  source: { commit: 'c'.repeat(40), dirty: false },
}

describe('trusted portable releases', () => {
  it('compares stable and prerelease versions without lexicographic or numeric-overflow errors', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0)
    expect(compareVersions('0.2.0', '0.2.0-dev')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0-beta.10', '1.0.0-beta.2')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0+build.1', '1.0.0+build.2')).toBe(0)
    expect(compareVersions('1.0.0-999999999999999999999', '1.0.0-999999999999999999998')).toBeGreaterThan(0)
    expect(() => compareVersions('01.0.0', '1.0.0')).toThrow()
    expect(() => compareVersions('1.0.0-beta.01', '1.0.0')).toThrow()
  })

  it('accepts exactly one compatible artifact from the pinned repository with integrity metadata', () => {
    expect(parsePublishedRelease(release).zip.sha256).toBe('a'.repeat(64))
    const foreign = structuredClone(release)
    foreign.assets[0].browser_download_url = 'https://example.com/update.zip'
    expect(() => parsePublishedRelease(foreign)).toThrow('trusted')
    expect(() => parsePublishedRelease({ ...release, assets: [...release.assets, release.assets[0]] })).toThrow('trusted')
    expect(() => parsePublishedRelease({ ...release, prerelease: true })).toThrow('stable')
    expect(() => parsePublishedRelease({ ...release, assets: [{ ...release.assets[0], digest: null }, release.assets[1]] })).toThrow()
  })

  it('rejects wrong architecture, version, checksums and unpublishable source metadata', () => {
    const published = parsePublishedRelease(release)
    expect(validateReleaseManifest(manifest, published).version).toBe('0.2.1')
    expect(() => validateReleaseManifest({ ...manifest, architecture: 'arm64' }, published)).toThrow()
    expect(() => validateReleaseManifest({ ...manifest, version: '0.2.2' }, published)).toThrow()
    expect(() => validateReleaseManifest({ ...manifest, asset: { ...manifest.asset, sha256: 'd'.repeat(64) } }, published)).toThrow()
    expect(releaseManifestSchema.safeParse({ ...manifest, version: '../../Windows' }).success).toBe(false)
    expect(() => assertPublicationReady(releaseManifestSchema.parse(manifest))).not.toThrow()
    expect(() => assertPublicationReady(releaseManifestSchema.parse({ ...manifest, source: { commit: null, dirty: true } }))).toThrow(
      'clean',
    )
  })
})
