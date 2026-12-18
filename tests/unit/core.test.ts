import { describe, expect, it } from 'vitest'
import { BACKUP_LIMITS, BACKUP_VERSION, createBackup, parseBackup } from '@core/domain/backup'
import { normalizeUrl } from '@core/domain/navigation'
import { normalizeSettings } from '@core/domain/settings'
import { DEFAULT_SETTINGS, type WorkspaceConfig } from '@core/domain/types'
import { isReservedInPage, matchShortcut } from '@core/shortcuts'
import { resolveDataRoot } from '@infra/platform/data-paths'
import { uniquePath } from '@infra/browser/file-names'

const config: WorkspaceConfig = {
  groups: [{ id: 'g-social', name: 'Social', collapsed: false }],
  accounts: [
    {
      id: 'acc-1',
      groupId: 'g-social',
      siteId: 'facebook',
      name: 'Personal',
      homeUrl: 'https://facebook.com/',
      color: 'blue',
      avatar: { kind: 'initials', text: 'P' },
      neverSleep: false,
      notifications: 'all',
    },
  ],
  settings: { ...DEFAULT_SETTINGS, theme: 'light', sidebarWidth: 300 },
}

describe('configuration backup format', () => {
  it('round-trips groups, accounts and settings and never contains session data', () => {
    const text = JSON.stringify(createBackup(config))
    const result = parseBackup(text)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config).toEqual(config)
    expect(text).not.toMatch(/cookie|password|token/iu)
  })

  it('fills settings added after an older backup was written with defaults', () => {
    const older = createBackup(config) as unknown as { config: { settings: Record<string, unknown> } }
    delete older.config.settings.theme
    delete older.config.settings.sidebarWidth
    const result = parseBackup(JSON.stringify(older))
    expect(result.ok && result.config.settings).toMatchObject({ theme: 'dark', sidebarWidth: DEFAULT_SETTINGS.sidebarWidth })
  })

  it('rejects files from newer versions, foreign files and unsafe identifiers', () => {
    const newer = { ...createBackup(config), version: BACKUP_VERSION + 1 }
    expect(parseBackup(JSON.stringify(newer))).toMatchObject({ ok: false, errors: [expect.stringContaining('newer version')] })
    expect(parseBackup('{"format":"something-else"}')).toMatchObject({ ok: false })
    expect(parseBackup('not json')).toMatchObject({ ok: false })
    const traversal = createBackup({ ...config, accounts: [{ ...config.accounts[0], id: '../../Windows' }] })
    expect(parseBackup(JSON.stringify(traversal))).toMatchObject({ ok: false, errors: [expect.stringContaining('invalid id')] })
  })

  it('drops pictures that are not small images, with a warning', () => {
    const bad = createBackup({
      ...config,
      accounts: [{ ...config.accounts[0], avatar: { kind: 'image', src: 'data:text/html;base64,PHNjcmlwdD4=' } }],
    })
    const result = parseBackup(JSON.stringify(bad))
    expect(result.ok && result.config.accounts[0].avatar).toEqual({ kind: 'initials', text: undefined })
    expect(result.ok && result.warnings.join()).toMatch(/picture/u)
    expect(parseBackup('x'.repeat(BACKUP_LIMITS.fileBytes + 1))).toMatchObject({ ok: false })
  })

  it('normalises stored settings: unknown keys ignored, invalid values replaced', () => {
    expect(normalizeSettings({ adblock: 'yes', sleepAfterMinutes: -5, theme: 'purple', sidebarWidth: 5000, extra: 1 })).toEqual({
      ...DEFAULT_SETTINGS,
      sidebarWidth: 420,
    })
  })
})

describe('addresses', () => {
  it('accepts web addresses and host names, rejects everything else', () => {
    expect(normalizeUrl('facebook.com')).toBe('https://facebook.com/')
    expect(normalizeUrl('http://127.0.0.1:8080/x')).toBe('http://127.0.0.1:8080/x')
    expect(normalizeUrl('file:///C:/Windows/win.ini')).toBeNull()
    expect(normalizeUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeUrl('two words')).toBeNull()
  })
})

describe('keyboard shortcuts', () => {
  const key = (value: string, modifiers: Partial<{ ctrl: boolean; alt: boolean; shift: boolean }> = {}) =>
    matchShortcut({ key: value, ctrl: false, alt: false, shift: false, meta: false, ...modifiers })

  it('maps keys to the same intents in the UI and in web pages', () => {
    expect(key('3', { alt: true })).toEqual({ type: 'account-index', index: 2 })
    expect(key('T', { ctrl: true, shift: true })).toEqual({ type: 'tab-reopen' })
    expect(key('t', { ctrl: true })).toEqual({ type: 'tab-new' })
    expect(key('9', { ctrl: true })).toEqual({ type: 'tab-index', index: -1 })
    expect(key('Tab', { ctrl: true, shift: true })).toEqual({ type: 'tab-step', delta: -1 })
    expect(key('ArrowLeft', { alt: true })).toEqual({ type: 'back' })
    expect(key('a')).toBeNull()
    expect(key('c', { ctrl: true })).toBeNull()
  })

  it('leaves Ctrl+K to websites while they have focus', () => {
    expect(isReservedInPage(key('k', { ctrl: true })!)).toBe(false)
    expect(isReservedInPage(key('w', { ctrl: true })!)).toBe(true)
  })
})

describe('data folder', () => {
  const base = { argv: [], env: {}, isPackaged: true, exePath: 'D:\\Tools\\ZE Browser\\app\\ZE Browser.exe', appPath: 'C:\\repo' }

  it('keeps personal data next to the portable app, separate from the program files', () => {
    expect(resolveDataRoot(base).root.replace(/\\/gu, '/')).toMatch(/ZE Browser\/data$/u)
    expect(resolveDataRoot(base).profile).toBe('portable')
  })

  it('uses a separate folder for development and honours explicit test folders', () => {
    expect(resolveDataRoot({ ...base, isPackaged: false }).root.replace(/\\/gu, '/')).toMatch(/repo\/\.local\/dev-data$/u)
    expect(resolveDataRoot({ ...base, env: { ZE_DATA_DIR: '/tmp/ze' } }).profile).toBe('custom')
    expect(resolveDataRoot({ ...base, argv: ['--data-dir=/tmp/x'], env: { ZE_DATA_DIR: '/tmp/ze' } }).root.replace(/\\/gu, '/')).toMatch(
      /\/tmp\/x$/u,
    )
  })
})

describe('download file names', () => {
  it('never overwrites existing files and strips folder parts and invalid characters', () => {
    const taken = new Set(['/d/report.pdf', '/d/report (1).pdf'].map((path) => path.replace(/\//gu, '\\')))
    const exists = (path: string) => taken.has(path.replace(/\//gu, '\\'))
    expect(uniquePath('/d', 'report.pdf', exists).replace(/\\/gu, '/')).toBe('/d/report (2).pdf')
    expect(uniquePath('/d', '..\\..\\evil.exe', () => false).replace(/\\/gu, '/')).toBe('/d/evil.exe')
    expect(uniquePath('/d', 'a<b>:c?.txt', () => false).replace(/\\/gu, '/')).toBe('/d/a_b__c_.txt')
    expect(uniquePath('/d', '...', () => false).replace(/\\/gu, '/')).toBe('/d/download')
  })
})
