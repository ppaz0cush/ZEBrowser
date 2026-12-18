import { describe, expect, it } from 'vitest'
import { createBackup, parseBackup } from '@core/domain/backup'
import { normalizeSettings } from '@core/domain/settings'
import { DEFAULT_SETTINGS, type WorkspaceConfig } from '@core/domain/types'
import { isReservedInPage, matchShortcut } from '@core/shortcuts'
import { resolveDataRoot } from '@infra/platform/data-paths'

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

  it('normalises stored settings: unknown keys ignored, invalid values replaced', () => {
    expect(normalizeSettings({ adblock: 'yes', sleepAfterMinutes: -5, theme: 'purple', sidebarWidth: 5000, extra: 1 })).toEqual({
      ...DEFAULT_SETTINGS,
      sidebarWidth: 420,
    })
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
