import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Account, type TabId } from '@core/domain/types'
import { unreadFromTitle } from '@modules/notifications/unread'
import type { AccountActivity, BrowserEngine, TabSeed, WorkspaceRecord } from '@modules/workspace/ports'
import { WorkspaceError, WorkspaceService } from '@modules/workspace/workspace-service'

/** Records what the service asks of the browser engine. */
class FakeEngine implements BrowserEngine {
  created: { accountId: string; tab: TabSeed }[] = []
  closed: TabId[] = []
  shown: (TabId | null)[] = []
  navigated: { tabId: TabId; url: string }[] = []
  discarded: string[] = []
  deleted: string[] = []
  cleared: { accountId: string; scope: string }[] = []
  reloaded: TabId[] = []
  busy = new Map<string, Partial<AccountActivity>>()

  createTab(accountId: string, tab: TabSeed) {
    this.created.push({ accountId, tab })
  }
  closeTab(tabId: TabId) {
    this.closed.push(tabId)
  }
  navigate(tabId: TabId, url: string) {
    this.navigated.push({ tabId, url })
  }
  goBack() {}
  goForward() {}
  reload(tabId: TabId) {
    this.reloaded.push(tabId)
  }
  stop() {}
  showTab(tabId: TabId | null) {
    this.shown.push(tabId)
  }
  discardAccount(accountId: string) {
    this.discarded.push(accountId)
  }
  deleteAccountData(accountId: string) {
    this.deleted.push(accountId)
  }
  clearAccountData(accountId: string, scope: string) {
    this.cleared.push({ accountId, scope })
    return Promise.resolve()
  }
  activity(accountId: string): AccountActivity {
    return { audible: false, capturing: false, downloading: false, popups: false, ...this.busy.get(accountId) }
  }
  get lastShown() {
    return this.shown[this.shown.length - 1]
  }
}

const account = (id: string, groupId: string, name: string, extra: Partial<Account> = {}): Account => ({
  id,
  groupId,
  siteId: 'custom:example.com',
  name,
  homeUrl: `https://example.com/${id}`,
  color: 'blue',
  avatar: { kind: 'initials' },
  neverSleep: false,
  notifications: 'all',
  ...extra,
})

function setup(record: Partial<WorkspaceRecord> = {}) {
  const engine = new FakeEngine()
  const saved: WorkspaceRecord[] = []
  let now = 1_000_000
  let counter = 0
  const initial: WorkspaceRecord = {
    groups: [{ id: 'g1', name: 'Social', collapsed: false }],
    accounts: [account('a1', 'g1', 'Alpha'), account('a2', 'g1', 'Beta'), account('a3', 'g1', 'Gamma')],
    settings: { ...DEFAULT_SETTINGS },
    lastAccountId: 'a2',
    tabs: {},
    initialized: true,
    ...record,
  }
  const service = new WorkspaceService({
    initial,
    engine,
    repository: { save: (value) => saved.push(structuredClone(value)) },
    clock: { now: () => now },
    newId: (prefix) => `${prefix}-${++counter}`,
  })
  return {
    service,
    engine,
    saved,
    advance: (ms: number) => {
      now += ms
    },
    session: (id: string) => service.getRuntime().sessions[id],
  }
}

describe('WorkspaceService', () => {
  it('loads only the start-up account at launch (lazy loading)', () => {
    const { service, engine, session } = setup()
    service.start()
    expect(engine.created.map((item) => item.accountId)).toEqual(['a2'])
    expect(session('a1').sleeping).toBe(true)
    expect(session('a2').sleeping).toBe(false)
    expect(engine.lastShown).toBe(session('a2').activeTabId)
  })

  it('starts with the first account when configured', () => {
    const { service, engine } = setup({ settings: { ...DEFAULT_SETTINGS, startup: 'first-account' } })
    service.start()
    expect(engine.created.map((item) => item.accountId)).toEqual(['a1'])
  })

  it('switches with one click: wakes a sleeping account once, then only shows its page', () => {
    const { service, engine, session } = setup()
    service.start()
    service.selectAccount('a1')
    expect(engine.created.map((item) => item.accountId)).toEqual(['a2', 'a1'])
    const tabA1 = session('a1').activeTabId
    expect(engine.lastShown).toBe(tabA1)

    service.selectAccount('a2')
    service.selectAccount('a1')
    // Already loaded pages are shown again, never recreated or reloaded.
    expect(engine.created).toHaveLength(2)
    expect(engine.lastShown).toBe(tabA1)
    expect(service.getRuntime().activeAccountId).toBe('a1')
  })

  it('restores saved tabs without loading them and loads only the active tab on wake', () => {
    const { service, engine, session } = setup({
      tabs: {
        a1: {
          tabs: [
            { id: 't1', url: 'https://example.com/1', title: 'One' },
            { id: 't2', url: 'https://example.com/2', title: 'Two' },
          ],
          activeTabId: 't2',
        },
      },
    })
    service.start()
    service.selectAccount('a1')
    expect(session('a1').tabs.map((tab) => tab.id)).toEqual(['t1', 't2'])
    expect(engine.created.filter((item) => item.accountId === 'a1').map((item) => item.tab.id)).toEqual(['t2'])
    service.selectTab('a1', 't1')
    expect(engine.created.filter((item) => item.accountId === 'a1').map((item) => item.tab.id)).toEqual(['t2', 't1'])
  })

  it('adds an account with a valid address, creating a default group when none exists', () => {
    const { service, engine } = setup({ groups: [], accounts: [], lastAccountId: null, initialized: false })
    expect(service.getRuntime().firstLaunch).toBe(true)
    const id = service.addAccount({
      groupId: '',
      name: '  Work  ',
      homeUrl: 'linkedin.com',
      color: 'teal',
      avatar: { kind: 'initials' },
      neverSleep: false,
      notifications: 'all',
    })
    const config = service.getConfig()
    expect(config.groups).toHaveLength(1)
    expect(config.accounts[0]).toMatchObject({
      id,
      name: 'Work',
      homeUrl: 'https://linkedin.com/',
      siteId: 'linkedin',
      groupId: config.groups[0].id,
    })
    expect(service.getRuntime()).toMatchObject({ activeAccountId: id, firstLaunch: false })
    expect(engine.created.at(-1)?.tab.url).toBe('https://linkedin.com/')
    expect(() => service.addAccount({ ...config.accounts[0], homeUrl: 'not a url' })).toThrow(WorkspaceError)
  })

  it('clears one account’s website data: the cache keeps pages, signing out reloads only its open pages', async () => {
    const { service, engine, session } = setup()
    service.start()
    service.selectAccount('a1')
    const pageA1 = session('a1').activeTabId!
    const pageA2 = session('a2').activeTabId!

    await service.clearAccountData('a1', 'cache')
    expect(engine.cleared).toEqual([{ accountId: 'a1', scope: 'cache' }])
    expect(engine.reloaded).toEqual([])

    await service.clearAccountData('a1', 'everything')
    expect(engine.cleared.at(-1)).toEqual({ accountId: 'a1', scope: 'everything' })
    expect(engine.reloaded).toEqual([pageA1])
    expect(engine.reloaded).not.toContain(pageA2)
    expect(service.getConfig().accounts.map((account) => account.id)).toEqual(['a1', 'a2', 'a3'])

    // A sleeping account has no pages to reload; its data is still cleared.
    await service.clearAccountData('a3', 'everything')
    expect(engine.cleared.at(-1)).toEqual({ accountId: 'a3', scope: 'everything' })
    expect(engine.reloaded).toEqual([pageA1])
    await expect(service.clearAccountData('missing', 'cache')).rejects.toBeInstanceOf(WorkspaceError)
  })

  it('deletes an account: closes its pages, deletes its login data and activates a neighbour', () => {
    const { service, engine } = setup()
    service.start()
    service.deleteAccount('a2')
    expect(engine.discarded).toContain('a2')
    expect(engine.deleted).toEqual(['a2'])
    expect(service.getConfig().accounts.map((item) => item.id)).toEqual(['a1', 'a3'])
    expect(service.getRuntime().activeAccountId).toBe('a3')
  })

  it('deleting a group can move its accounts or delete them with their data', () => {
    const { service, engine } = setup({
      groups: [
        { id: 'g1', name: 'Social', collapsed: false },
        { id: 'g2', name: 'Forum', collapsed: false },
      ],
      accounts: [account('a1', 'g1', 'Alpha'), account('a2', 'g2', 'Beta')],
    })
    service.start()
    service.deleteGroup('g2', { kind: 'move-accounts', targetGroupId: 'g1' })
    expect(service.getConfig().accounts.map((item) => [item.id, item.groupId])).toEqual([
      ['a1', 'g1'],
      ['a2', 'g1'],
    ])
    service.addGroup('Temp')
    const temp = service.getConfig().groups[1].id
    service.moveAccountToGroup('a1', temp)
    service.deleteGroup(temp, { kind: 'delete-accounts' })
    expect(engine.deleted).toEqual(['a1'])
    expect(service.getConfig().accounts.map((item) => item.id)).toEqual(['a2'])
  })

  it('pages opening links create tabs in the same account, next to the opener', () => {
    const { service, session } = setup()
    service.start()
    const opener = session('a2').activeTabId!
    service.openTab('a2', 'https://example.com/second')
    service.selectTab('a2', opener)
    service.tabOpenedByPage(opener, { id: 'popup-tab', url: 'https://example.com/link', title: 'Link' }, true)
    expect(session('a2').tabs.map((tab) => tab.id)).toEqual([opener, 'popup-tab', expect.any(String)])
    expect(session('a2').activeTabId).toBe(opener)
    service.tabOpenedByPage(opener, { id: 'fg-tab', url: 'https://example.com/fg', title: 'Fg' }, false)
    expect(session('a2').activeTabId).toBe('fg-tab')
  })

  it('reopens closed tabs, including the last real address of a tab showing an invalid address', () => {
    const { service, session, engine } = setup()
    service.start()
    const tabId = session('a2').activeTabId!
    service.navigate('a2', tabId, 'this is not an address')
    expect(session('a2').tabs[0].state).toBe('invalid-url')
    service.closeTab('a2', tabId)
    expect(engine.closed).toContain(tabId)
    expect(session('a2').tabs).toHaveLength(0)
    service.reopenClosedTab('a2')
    expect(session('a2').tabs[0].url).toBe('https://example.com/a2')
  })

  it('derives unread counts from page titles and respects "mark as read" and notification settings', () => {
    expect(unreadFromTitle('(3) Facebook')).toBe(3)
    expect(unreadFromTitle('[12] Inbox')).toBe(12)
    expect(unreadFromTitle('Facebook')).toBe(0)
    const { service, session } = setup({ accounts: [account('a1', 'g1', 'Alpha'), account('a2', 'g1', 'Beta', { notifications: 'off' })] })
    service.start()
    service.selectAccount('a1')
    const tab = session('a1').activeTabId!
    service.tabChanged(tab, { title: '(2) Feed' })
    expect(session('a1').unread).toBe(2)
    service.markRead('a1')
    expect(session('a1').unread).toBe(0)
    service.tabChanged(tab, { title: '(2) Feed' })
    expect(session('a1').unread).toBe(0)
    service.tabChanged(tab, { title: '(5) Feed' })
    expect(session('a1').unread).toBe(5)
    service.selectAccount('a2')
    service.tabChanged(session('a2').activeTabId!, { title: '(9) Muted site' })
    expect(session('a2').unread).toBe(0)
  })

  it('puts idle background accounts to sleep, except active, never-sleep and busy ones', () => {
    const { service, engine, advance, session } = setup({
      accounts: [
        account('a1', 'g1', 'Alpha'),
        account('a2', 'g1', 'Beta'),
        account('a3', 'g1', 'Gamma', { neverSleep: true }),
        account('a4', 'g1', 'Delta'),
      ],
      lastAccountId: 'a1',
    })
    service.start()
    for (const id of ['a2', 'a3', 'a4', 'a1']) service.selectAccount(id)
    engine.busy.set('a4', { audible: true })
    advance(14 * 60_000)
    expect(service.sleepIdleAccounts()).toEqual([])
    advance(2 * 60_000)
    expect(service.sleepIdleAccounts()).toEqual(['a2'])
    expect(session('a2').sleeping).toBe(true)
    expect(session('a1').sleeping).toBe(false)
    expect(session('a3').sleeping).toBe(false)
    expect(session('a4').sleeping).toBe(false)
    engine.busy.delete('a4')
    expect(service.sleepIdleAccounts()).toEqual(['a4'])
  })

  it('import keeps the login session of accounts that already exist and removes the others', () => {
    const { service, engine } = setup()
    service.start()
    const config = service.getConfig()
    service.importConfig({
      groups: config.groups,
      accounts: [config.accounts[1], account('new', 'g1', 'New one')],
      settings: { ...config.settings, theme: 'light' },
    })
    expect(engine.deleted.sort()).toEqual(['a1', 'a3'])
    expect(service.getConfig().accounts.map((item) => item.id)).toEqual(['a2', 'new'])
    expect(service.getRuntime().activeAccountId).toBe('a2')
    expect(service.getSettings().theme).toBe('light')
  })

  it('saves only when something changed, including open tabs and the last account', () => {
    const { service, saved } = setup()
    service.start()
    service.saveIfDirty()
    expect(saved).toHaveLength(0)
    service.selectAccount('a3')
    service.openTab('a3', 'https://example.com/extra')
    service.saveIfDirty()
    expect(saved).toHaveLength(1)
    expect(saved[0].lastAccountId).toBe('a3')
    expect(saved[0].tabs.a3.tabs.map((tab) => tab.url)).toEqual(['https://example.com/a3', 'https://example.com/extra'])
    service.saveIfDirty()
    expect(saved).toHaveLength(1)
  })
})
