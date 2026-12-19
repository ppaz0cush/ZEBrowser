import type { AccountId, AppSettings, BrowserTab, ClearDataScope, TabId, WorkspaceConfig } from '@core/domain/types'

/** Minimal description of a tab, enough to (re)create its page. */
export interface TabSeed {
  id: TabId
  url: string
  title: string
}

/** What may make an account unsafe to put to sleep. Unknown activity counts as busy. */
export interface AccountActivity {
  audible: boolean
  /** Camera, microphone or screen sharing was granted to a page of this account. */
  capturing: boolean
  downloading: boolean
  /** A popup window (e.g. a sign-in window) of this account is open. */
  popups: boolean
}

/**
 * Live web pages. Implemented with Electron WebContentsViews in the app and with fakes in tests.
 * Every account's pages use that account's own persistent session.
 */
export interface BrowserEngine {
  createTab(accountId: AccountId, tab: TabSeed): void
  closeTab(tabId: TabId): void
  navigate(tabId: TabId, url: string): void
  goBack(tabId: TabId): void
  goForward(tabId: TabId): void
  reload(tabId: TabId): void
  stop(tabId: TabId): void
  /** Shows this tab's page in the content area; null shows no page. */
  showTab(tabId: TabId | null): void
  /** Closes all pages and popups of an account. Its login session stays on disk. */
  discardAccount(accountId: AccountId): void
  /** Deletes the account's local login data (cookies, storage, cache). Its pages are already closed. */
  deleteAccountData(accountId: AccountId): void
  /**
   * Clears an existing account's website data: 'cache' keeps its logins; 'everything' removes
   * cookies, storage and cache (signing it out) and closes its popups. Its pages stay open.
   */
  clearAccountData(accountId: AccountId, scope: ClearDataScope): Promise<void>
  activity(accountId: AccountId): AccountActivity
}

/** Page events reported by the engine. */
export interface EngineEvents {
  tabChanged(tabId: TabId, patch: Partial<Omit<BrowserTab, 'id'>>): void
  /** A page opened a link in a new tab; the engine already created and loads its page. */
  tabOpenedByPage(openerTabId: TabId, tab: TabSeed, background: boolean): void
  /** A page closed itself (window.close()). */
  tabClosedByPage(tabId: TabId): void
}

export interface StoredTabs {
  tabs: TabSeed[]
  activeTabId: TabId | null
}

/** Everything that is saved between launches (never login data). */
export interface WorkspaceRecord extends WorkspaceConfig {
  lastAccountId: AccountId | null
  tabs: Record<AccountId, StoredTabs>
  /** False until the user has created or imported a workspace (shows the welcome screen). */
  initialized: boolean
}

export interface WorkspaceRepository {
  /** Saves atomically: either the whole record is stored or nothing changes. */
  save(record: WorkspaceRecord): void
}

export interface Clock {
  now(): number
}

export type IdGenerator = (prefix: 'acc' | 'grp' | 'tab') => string

export type SettingsListener = (settings: AppSettings, previous: AppSettings) => void
