import {
  type BrowserWindow,
  WebContentsView,
  shell,
  type BrowserWindowConstructorOptions,
  type HandlerDetails,
  type Input,
  type Rectangle,
  type WebContents,
  type WebPreferences,
  type WindowOpenHandlerResponse,
} from 'electron'
import contextMenu from 'electron-context-menu'
import { hostOf, isWebUrl } from '@core/domain/navigation'
import type { AccountId, BrowserTab, TabId } from '@core/domain/types'
import type { FindState } from '@core/ipc/contract'
import { isReservedInPage, matchShortcut, type ShortcutIntent } from '@core/shortcuts'
import type { AccountActivity, BrowserEngine, EngineEvents, TabSeed } from '@modules/workspace/ports'
import { redactUrl, type Logger } from '../platform/logger'
import type { AccountSessions } from './account-sessions'
import { fetchFavicon } from './favicons'

interface Page {
  tabId: TabId
  accountId: AccountId
  view: WebContentsView
  /** Closed by the app (not by the page itself). */
  closing: boolean
  /** The last main-frame load failed: keep showing the error until the next load. */
  failed: boolean
  disposeMenu: () => void
}

export interface ViewEngineDeps {
  window: BrowserWindow
  sessions: AccountSessions
  log: Logger
  newTabId: () => TabId
  allowDevTools: boolean
  deleteAccountData: (accountId: AccountId) => void
  isDownloading: (accountId: AccountId) => boolean
  isCapturing: (accountId: AccountId) => boolean
  /** A page navigated or closed (ends camera/microphone use, drops its prompts). */
  pageReset: (webContentsId: number) => void
  pageGone: (webContentsId: number) => void
  /** A page asked to open another application (mailto: …) through a link opened in a new window. */
  askExternal: (contents: WebContents, accountId: AccountId, url: string) => void
  onIntent: (intent: ShortcutIntent) => void
  /** Find, zoom, full screen or popup state changed. */
  onChange: () => void
}

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5]

/** Readable reasons for common network errors (Chromium net error codes). */
function describeLoadError(code: number, description: string): string {
  switch (code) {
    case -105:
      return 'The website address could not be found.'
    case -106:
      return 'This computer is offline.'
    case -102:
    case -118:
      return 'The website did not respond.'
    case -200:
    case -201:
    case -202:
      return 'The website’s security certificate is not valid, so the connection is not safe.'
    default:
      return `The page could not be loaded (${description}).`
  }
}

function webPreferencesFor(sessions: AccountSessions, accountId: AccountId, allowDevTools: boolean): WebPreferences {
  return {
    session: sessions.get(accountId),
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInSubFrames: false,
    nodeIntegrationInWorker: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    navigateOnDragDrop: false,
    safeDialogs: true,
    spellcheck: true,
    devTools: allowDevTools,
  }
}

/**
 * Web pages as Electron WebContentsViews: one per tab, inside the account's own session.
 * Only the active tab of the active account is visible; all other loaded pages stay alive but
 * hidden, so switching accounts or tabs is instant and keeps page state.
 */
export class ViewEngine implements BrowserEngine {
  private events: EngineEvents | null = null
  private readonly pages = new Map<TabId, Page>()
  private shown: TabId | null = null
  private bounds: Rectangle | null = null
  private overlay = false
  private htmlFullscreen: TabId | null = null
  private readonly popups = new Map<AccountId, Set<BrowserWindow>>()
  private find: FindState | null = null

  constructor(private readonly deps: ViewEngineDeps) {
    deps.window.on('resize', () => this.applyLayout())
    deps.window.on('leave-full-screen', () => {
      if (this.htmlFullscreen) {
        this.htmlFullscreen = null
        this.applyLayout()
        this.deps.onChange()
      }
    })
  }

  setEvents(events: EngineEvents): void {
    this.events = events
  }

  // ------------------------------------------------------------ BrowserEngine

  createTab(accountId: AccountId, tab: TabSeed): void {
    const page = this.addPage(accountId, tab.id, new WebContentsView({ webPreferences: this.webPreferences(accountId) }))
    this.load(page, tab.url)
  }

  closeTab(tabId: TabId): void {
    const page = this.pages.get(tabId)
    if (!page) return
    this.removePage(page)
    if (this.shown === tabId) this.shown = null
    this.applyLayout()
  }

  navigate(tabId: TabId, url: string): void {
    const page = this.pages.get(tabId)
    if (page) this.load(page, url)
  }

  goBack(tabId: TabId): void {
    const history = this.pages.get(tabId)?.view.webContents.navigationHistory
    if (history?.canGoBack()) history.goBack()
  }

  goForward(tabId: TabId): void {
    const history = this.pages.get(tabId)?.view.webContents.navigationHistory
    if (history?.canGoForward()) history.goForward()
  }

  reload(tabId: TabId): void {
    const page = this.pages.get(tabId)
    if (!page) return
    page.failed = false
    const contents = page.view.webContents
    // A failed first load has no history entry to reload.
    if (contents.getURL()) contents.reload()
  }

  stop(tabId: TabId): void {
    this.pages.get(tabId)?.view.webContents.stop()
  }

  showTab(tabId: TabId | null): void {
    if (this.shown === tabId) return
    if (this.find) this.stopFind()
    this.shown = tabId
    this.applyLayout()
    const page = tabId ? this.pages.get(tabId) : undefined
    if (page && this.deps.window.isFocused() && !this.overlay) page.view.webContents.focus()
    this.deps.onChange()
  }

  discardAccount(accountId: AccountId): void {
    for (const page of [...this.pages.values()]) if (page.accountId === accountId) this.removePage(page)
    for (const popup of this.popups.get(accountId) ?? []) if (!popup.isDestroyed()) popup.close()
    this.popups.delete(accountId)
    if (this.shown && !this.pages.has(this.shown)) this.shown = null
    this.applyLayout()
  }

  deleteAccountData(accountId: AccountId): void {
    this.deps.deleteAccountData(accountId)
  }

  activity(accountId: AccountId): AccountActivity {
    const pages = [...this.pages.values()].filter((page) => page.accountId === accountId)
    return {
      audible: pages.some((page) => !page.view.webContents.isDestroyed() && page.view.webContents.isCurrentlyAudible()),
      capturing: this.deps.isCapturing(accountId),
      downloading: this.deps.isDownloading(accountId),
      popups: [...(this.popups.get(accountId) ?? [])].some((popup) => !popup.isDestroyed()),
    }
  }

  // ------------------------------------------------------------ layout, find, zoom

  /** Content area reported by the UI; `overlay` hides the page while a menu or dialog covers it. */
  setLayout(bounds: Rectangle | null, overlay: boolean): void {
    this.bounds = bounds
    this.overlay = overlay
    this.applyLayout()
  }

  focusShownPage(): void {
    const page = this.shown ? this.pages.get(this.shown) : undefined
    if (page && !this.overlay) page.view.webContents.focus()
  }

  getFind(): FindState | null {
    return this.find
  }

  findInPage(text: string, forward: boolean, findNext: boolean): void {
    const page = this.shown ? this.pages.get(this.shown) : undefined
    if (!page) return
    if (!text) {
      this.stopFind()
      return
    }
    if (this.find?.text !== text) this.find = { tabId: page.tabId, text, activeMatch: 0, matches: 0 }
    page.view.webContents.findInPage(text, { forward, findNext })
    this.deps.onChange()
  }

  stopFind(): void {
    const page = this.find ? this.pages.get(this.find.tabId) : undefined
    page?.view.webContents.stopFindInPage('keepSelection')
    this.find = null
    this.deps.onChange()
  }

  zoomShown(action: 'in' | 'out' | 'reset'): void {
    if (this.shown) this.zoom(this.shown, action)
  }

  zoomPercent(): number {
    const page = this.shown ? this.pages.get(this.shown) : undefined
    return page && !page.view.webContents.isDestroyed() ? Math.round(page.view.webContents.getZoomFactor() * 100) : 100
  }

  isHtmlFullscreen(): boolean {
    return this.htmlFullscreen !== null
  }

  /** Download and restart is explicit consent to close pages; ordinary closes retain their prompts. */
  prepareForRestart(): void {
    const contents = [
      ...[...this.pages.values()].map((page) => page.view.webContents),
      ...[...this.popups.values()].flatMap((windows) => [...windows].map((window) => window.webContents)),
    ]
    for (const page of contents) if (!page.isDestroyed()) page.once('will-prevent-unload', (event) => event.preventDefault())
  }

  /** Test and diagnostics helper: tab id of a page. */
  tabOf(contents: WebContents): TabId | undefined {
    return [...this.pages.values()].find((page) => page.view.webContents === contents)?.tabId
  }

  // ------------------------------------------------------------ internals

  private webPreferences(accountId: AccountId): WebPreferences {
    return webPreferencesFor(this.deps.sessions, accountId, this.deps.allowDevTools)
  }

  private load(page: Page, url: string): void {
    page.failed = false
    page.view.webContents.loadURL(url).catch(() => {
      // Failures are reported through 'did-fail-load'.
    })
  }

  private applyLayout(): void {
    const window = this.deps.window
    if (window.isDestroyed()) return
    for (const page of this.pages.values()) {
      const isShown = page.tabId === this.shown
      if (isShown && this.htmlFullscreen === page.tabId) {
        const [width, height] = window.getContentSize()
        page.view.setBounds({ x: 0, y: 0, width, height })
        page.view.setVisible(true)
      } else if (isShown && this.bounds && !this.overlay && this.bounds.width > 0 && this.bounds.height > 0) {
        page.view.setBounds({
          x: Math.round(this.bounds.x),
          y: Math.round(this.bounds.y),
          width: Math.round(this.bounds.width),
          height: Math.round(this.bounds.height),
        })
        page.view.setVisible(true)
      } else {
        page.view.setVisible(false)
      }
    }
  }

  private zoom(tabId: TabId, action: 'in' | 'out' | 'reset'): void {
    const contents = this.pages.get(tabId)?.view.webContents
    if (!contents || contents.isDestroyed()) return
    const current = contents.getZoomFactor()
    let next = 1
    if (action === 'in') next = ZOOM_STEPS.find((step) => step > current + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]
    if (action === 'out') next = [...ZOOM_STEPS].reverse().find((step) => step < current - 0.001) ?? ZOOM_STEPS[0]
    contents.setZoomFactor(next)
    this.deps.onChange()
  }

  private addPage(accountId: AccountId, tabId: TabId, view: WebContentsView): Page {
    view.setVisible(false)
    view.setBackgroundColor('#ffffff')
    this.deps.window.contentView.addChildView(view)
    const page: Page = { tabId, accountId, view, closing: false, failed: false, disposeMenu: () => {} }
    this.pages.set(tabId, page)
    this.wirePage(page)
    return page
  }

  private removePage(page: Page): void {
    page.closing = true
    this.pages.delete(page.tabId)
    page.disposeMenu()
    if (this.find?.tabId === page.tabId) this.find = null
    if (this.htmlFullscreen === page.tabId) this.htmlFullscreen = null
    const contents = page.view.webContents
    this.deps.pageGone(contents.id)
    if (!this.deps.window.isDestroyed()) this.deps.window.contentView.removeChildView(page.view)
    if (!contents.isDestroyed()) contents.close()
  }

  private report(page: Page, patch: Partial<Omit<BrowserTab, 'id'>>): void {
    if (!page.closing) this.events?.tabChanged(page.tabId, patch)
  }

  private history(page: Page): Pick<BrowserTab, 'canGoBack' | 'canGoForward'> {
    const history = page.view.webContents.navigationHistory
    return { canGoBack: history.canGoBack(), canGoForward: history.canGoForward() }
  }

  private wirePage(page: Page): void {
    const contents = page.view.webContents
    contents.on('page-title-updated', (_event, title) => this.report(page, { title }))
    contents.on('did-start-loading', () => {
      if (!page.failed) this.report(page, { state: 'loading', error: undefined })
    })
    contents.on('did-stop-loading', () => {
      if (!page.failed) this.report(page, { state: 'ready', ...this.history(page) })
    })
    contents.on('did-navigate', (_event, url) => {
      this.deps.pageReset(contents.id)
      this.report(page, { url, ...this.history(page) })
    })
    contents.on('did-navigate-in-page', (_event, url, isMainFrame) => {
      if (isMainFrame) this.report(page, { url, ...this.history(page) })
    })
    contents.on('did-fail-load', (_event, code, description, validatedUrl, isMainFrame) => {
      // -3 = aborted (e.g. a new navigation replaced this one).
      if (!isMainFrame || code === -3) return
      page.failed = true
      this.deps.log.info(`page failed to load: ${code} ${redactUrl(validatedUrl)}`)
      this.report(page, { state: 'unavailable', url: validatedUrl, error: describeLoadError(code, description), audible: false })
    })
    contents.on('render-process-gone', (_event, details) => {
      if (details.reason === 'clean-exit') return
      this.deps.log.warn(`page process ended: ${details.reason}`)
      this.report(page, { state: 'crashed', audible: false })
    })
    contents.on('audio-state-changed', (event) => this.report(page, { audible: event.audible }))
    contents.on('page-favicon-updated', (_event, favicons) => {
      const url = favicons[0]
      if (!url) return
      void fetchFavicon(contents.session, url).then((favicon) => {
        if (favicon && !contents.isDestroyed()) this.report(page, { favicon })
      })
    })
    contents.on('zoom-changed', (_event, direction) => this.zoom(page.tabId, direction === 'in' ? 'in' : 'out'))
    contents.on('found-in-page', (_event, result) => {
      if (this.find?.tabId !== page.tabId || !result.finalUpdate) return
      this.find = { ...this.find, activeMatch: result.activeMatchOrdinal, matches: result.matches }
      this.deps.onChange()
    })
    contents.on('enter-html-full-screen', () => {
      this.htmlFullscreen = page.tabId
      this.applyLayout()
      this.deps.onChange()
    })
    contents.on('leave-html-full-screen', () => {
      this.htmlFullscreen = null
      this.applyLayout()
      this.deps.onChange()
    })
    contents.on('before-input-event', (event, input) => this.onInput(event, input))
    contents.on('will-navigate', (event) => this.guardNavigation(event, contents, page.accountId))
    contents.on('will-attach-webview', (event) => event.preventDefault())
    contents.on('destroyed', () => {
      this.deps.pageGone(contents.id)
      if (page.closing) return
      // The page closed itself (window.close()).
      this.pages.delete(page.tabId)
      page.disposeMenu()
      if (!this.deps.window.isDestroyed()) this.deps.window.contentView.removeChildView(page.view)
      this.events?.tabClosedByPage(page.tabId)
    })
    contents.setWindowOpenHandler((details) => this.onWindowOpen(page, details))
    contents.on('did-create-window', (window) => this.adoptPopup(page.accountId, window))
    page.disposeMenu = this.attachContextMenu(contents, (url, background) => this.openTabFromPage(page, url, background))
  }

  /**
   * Pages may only navigate to web addresses. Links to other applications (mailto:, tel:, app
   * links) are handed to Windows after the user confirms; files and scripts are refused.
   */
  private guardNavigation(event: Electron.Event<{ url: string }>, contents: WebContents, accountId: AccountId): void {
    const { url } = event
    if (isWebUrl(url) || url.startsWith('about:')) return
    event.preventDefault()
    if (/^[a-z][a-z0-9+.-]*:/iu.test(url)) this.deps.askExternal(contents, accountId, url)
  }

  private onInput(event: Electron.Event, input: Input): void {
    if (input.type !== 'keyDown') return
    const intent = matchShortcut({ key: input.key, ctrl: input.control, alt: input.alt, shift: input.shift, meta: input.meta })
    if (intent && isReservedInPage(intent)) {
      event.preventDefault()
      this.deps.onIntent(intent)
    } else if (input.key === 'Escape' && this.find) {
      event.preventDefault()
      this.stopFind()
    }
  }

  /**
   * Links that open a new window: popups with window features (typically sign-in windows) open
   * as real popup windows in the same account session, so the opener relationship needed by
   * "Sign in with …" flows is kept. Everything else becomes a tab of the same account. The new
   * page created by Chromium is adopted as-is (opener, POST data and window name preserved).
   */
  private onWindowOpen(page: Page, details: HandlerDetails): WindowOpenHandlerResponse {
    const { url, disposition, features } = details
    if (!isWebUrl(url) && url !== 'about:blank' && url !== '') {
      if (/^[a-z][a-z0-9+.-]*:/iu.test(url)) this.deps.askExternal(page.view.webContents, page.accountId, url)
      return { action: 'deny' }
    }
    if (disposition === 'new-window' && features.trim() !== '') {
      return { action: 'allow', outlivesOpener: false, overrideBrowserWindowOptions: this.popupOptions() }
    }
    const background = disposition === 'background-tab'
    return {
      action: 'allow',
      outlivesOpener: true,
      createWindow: (options) => {
        const adopted = (options as BrowserWindowConstructorOptions & { webContents?: WebContents }).webContents
        const tabId = this.deps.newTabId()
        const view = adopted
          ? new WebContentsView({ webContents: adopted })
          : new WebContentsView({ webPreferences: this.webPreferences(page.accountId) })
        const created = this.addPage(page.accountId, tabId, view)
        if (!adopted) this.load(created, url)
        this.events?.tabOpenedByPage(page.tabId, { id: tabId, url: url || 'about:blank', title: url ? hostOf(url) : 'New tab' }, background)
        return view.webContents
      },
    }
  }

  private openTabFromPage(page: Page, url: string, background: boolean): void {
    if (!isWebUrl(url)) return
    const tabId = this.deps.newTabId()
    const created = this.addPage(page.accountId, tabId, new WebContentsView({ webPreferences: this.webPreferences(page.accountId) }))
    this.load(created, url)
    this.events?.tabOpenedByPage(page.tabId, { id: tabId, url, title: hostOf(url) }, background)
  }

  private popupOptions(): BrowserWindowConstructorOptions {
    return {
      parent: this.deps.window,
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webviewTag: false,
        safeDialogs: true,
        devTools: this.deps.allowDevTools,
      },
    }
  }

  /** Popup windows (e.g. sign-in windows) of an account: same session, real origin in the title. */
  private adoptPopup(accountId: AccountId, window: BrowserWindow): void {
    const set = this.popups.get(accountId) ?? new Set<BrowserWindow>()
    set.add(window)
    this.popups.set(accountId, set)
    window.removeMenu()
    const contents = window.webContents
    const updateTitle = () => {
      if (!window.isDestroyed()) window.setTitle(`${contents.getTitle() || 'Loading…'} — ${hostOf(contents.getURL()) || 'popup'}`)
    }
    contents.on('page-title-updated', (event) => {
      event.preventDefault()
      updateTitle()
    })
    contents.on('did-navigate', () => {
      this.deps.pageReset(contents.id)
      updateTitle()
    })
    contents.on('will-navigate', (event) => this.guardNavigation(event, contents, accountId))
    contents.on('will-attach-webview', (event) => event.preventDefault())
    contents.setWindowOpenHandler((details) => {
      if (!isWebUrl(details.url) && details.url !== 'about:blank') {
        if (/^[a-z][a-z0-9+.-]*:/iu.test(details.url)) this.deps.askExternal(contents, accountId, details.url)
        return { action: 'deny' }
      }
      return { action: 'allow', outlivesOpener: false, overrideBrowserWindowOptions: this.popupOptions() }
    })
    contents.on('did-create-window', (child) => this.adoptPopup(accountId, child))
    const disposeMenu = this.attachContextMenu(contents, () => {})
    window.once('closed', () => {
      disposeMenu()
      this.deps.pageGone(contents.id)
      set.delete(window)
      this.deps.onChange()
    })
    this.deps.onChange()
  }

  private attachContextMenu(contents: WebContents, openInTab: (url: string, background: boolean) => void): () => void {
    return contextMenu({
      window: contents,
      showSaveImageAs: true,
      showCopyImage: true,
      showCopyLink: true,
      showSelectAll: true,
      showSearchWithGoogle: false,
      showLookUpSelection: false,
      showServices: false,
      showInspectElement: this.deps.allowDevTools,
      prepend: (_defaults, params) => {
        const isLink = isWebUrl(params.linkURL)
        return [
          { label: 'Open link in new tab', visible: isLink, click: () => openInTab(params.linkURL, true) },
          { label: 'Open link in default browser', visible: isLink, click: () => void shell.openExternal(params.linkURL) },
          { type: 'separator', visible: isLink },
        ]
      },
    })
  }
}
