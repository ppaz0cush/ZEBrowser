import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, dialog, Menu, session, shell, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { originOf } from '@core/domain/navigation'
import { IPC_CHANNELS } from '@core/ipc/channels'
import type { AppInfo, Notice } from '@core/ipc/contract'
import { needsUiFocus, type ShortcutIntent } from '@core/shortcuts'
import { memoryUsage } from '@modules/performance/memory-usage'
import { WorkspaceError, WorkspaceService } from '@modules/workspace/workspace-service'
import { AdblockService } from '@infra/adblock/adblock-service'
import { BackupService } from '@infra/backup/backup-service'
import { AccountSessions } from '@infra/browser/account-sessions'
import { AccountNotifications, notificationIdentity, NotificationSetupError } from '@infra/browser/notifications'
import { DownloadManager } from '@infra/browser/downloads'
import { PermissionController } from '@infra/browser/permissions'
import { ProfileCleaner } from '@infra/browser/profile-cleaner'
import { ViewEngine } from '@infra/browser/view-engine'
import { registerCommandServer, type CommandHandlers } from '@infra/ipc/command-server'
import { StatePublisher } from '@infra/ipc/state-publisher'
import { DatabaseError, type AppDatabase } from '@infra/persistence/database'
import { AutomaticCopies } from '@infra/persistence/automatic-copies'
import { askWithDialog, openSettingsDatabase, RECOVERY_CHOICES, type RecoveryChoice } from './database-recovery'
import { automaticCopiesDir } from '@infra/persistence/recovery'
import { MetaStore, PendingDeletions, PermissionStore } from '@infra/persistence/stores'
import { loadWorkspace, SqliteWorkspaceRepository } from '@infra/persistence/workspace-repository'
import { prepareDataPaths, resolveDataRoot, type DataPaths } from '@infra/platform/data-paths'
import { createLogger, type Logger } from '@infra/platform/logger'
import { GitHubUpdateSource, UpdateError } from '@infra/updates/github-source'
import { UpdateService } from '@infra/updates/update-service'
import { registerAppScheme, serveUi, UI_ORIGIN } from './app-protocol'
import { captureWindowState, createMainWindow, titleBarOverlay, windowBackground, type WindowState } from './main-window'

/** Set by `electron-vite dev`: the UI is served by the Vite dev server instead of app://ui. */
const DEV_RENDERER_URL = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL
/** Automated tests: keep hidden or occluded windows fully active. */
const TEST_MODE = process.env.ZE_TEST === '1'
const SAVE_DELAY_MS = 400
const SLEEP_CHECK_MS = 60_000

const newId = (prefix: string) => `${prefix}-${randomUUID()}`

function fail(title: string, message: string): void {
  dialog.showErrorBox(title, message)
  app.exit(1)
}

/** Automated tests cannot click native dialogs; they choose the recovery answer up front. */
function testRecoveryChoice(): (() => RecoveryChoice) | null {
  const choice = process.env.ZE_TEST_RECOVERY
  if (!TEST_MODE || !choice || !(RECOVERY_CHOICES as readonly string[]).includes(choice)) return null
  return () => choice as RecoveryChoice
}

/** Paths and single-instance lock must be settled before Chromium touches any storage. */
function preparePaths(): DataPaths | null {
  try {
    if (app.isPackaged) {
      const portableRoot = dirname(dirname(process.execPath))
      if (existsSync(join(portableRoot, '.ze-update-journal')) || existsSync(join(portableRoot, '.ze-update-lock'))) {
        fail(
          'ZE Browser update in progress',
          'An update is running or needs recovery. Start ZE Browser with Start.bat after the update finishes. Your data has not been reset.',
        )
        return null
      }
    }
    const { root, profile } = resolveDataRoot({
      argv: process.argv,
      env: process.env,
      isPackaged: app.isPackaged,
      exePath: process.execPath,
      appPath: app.getAppPath(),
    })
    const paths = prepareDataPaths(root, profile)
    if (process.platform === 'win32') {
      const identity = notificationIdentity(paths.root)
      app.setAppUserModelId(identity.appId)
      app.setToastActivatorCLSID(identity.clsid)
    }
    app.setPath('userData', paths.browser)
    app.setPath('sessionData', paths.browser)
    app.setPath('crashDumps', join(paths.root, 'crash-dumps'))
    app.setAppLogsPath(paths.logs)
    return paths
  } catch (error) {
    fail('ZE Browser', error instanceof Error ? error.message : String(error))
    return null
  }
}

registerAppScheme()
// The packaged app never exposes a debugging interface (automated tests of the real portable
// build set ZE_TEST=1 to connect to the UI).
const REMOTE_DEBUGGING = ['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address']
const debuggingRefused = app.isPackaged && !TEST_MODE && REMOTE_DEBUGGING.some((name) => app.commandLine.hasSwitch(name))
if (debuggingRefused) {
  for (const name of REMOTE_DEBUGGING) app.commandLine.removeSwitch(name)
  dialog.showErrorBox('ZE Browser', 'ZE Browser does not start with remote debugging enabled.')
  app.exit(1)
}
if (TEST_MODE) {
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.commandLine.appendSwitch('disable-background-timer-throttling')
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
  // Synthetic camera and microphone, so permission tests need no real devices.
  app.commandLine.appendSwitch('use-fake-device-for-media-stream')
}

const paths = debuggingRefused ? null : preparePaths()
if (paths) {
  // The lock lives in the data folder: two copies of the portable app in different folders run
  // independently, but the same data folder is never opened twice.
  if (!app.requestSingleInstanceLock()) app.quit()
  else void start(paths)
}

async function start(paths: DataPaths): Promise<void> {
  const log = createLogger(paths.logs, { console: !app.isPackaged })
  log.info(`ZE Browser ${app.getVersion()} starting (${paths.profile} data folder, Electron ${process.versions.electron})`)
  app.on('web-contents-created', (_event, contents) => contents.on('will-attach-webview', (event) => event.preventDefault()))
  // Never hand a Windows client certificate to websites: it would identify the person and link
  // separate accounts. Requests continue without a certificate.
  app.on('select-client-certificate', (event, _contents, _url, _list, callback) => {
    event.preventDefault()
    callback()
  })
  await app.whenReady()
  Menu.setApplicationMenu(null)
  // The UI (default session) needs no website permissions except writing to the clipboard.
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(permission === 'clipboard-sanitized-write'),
  )
  session.defaultSession.setPermissionCheckHandler((_contents, permission) => permission === 'clipboard-sanitized-write')
  if (!DEV_RENDERER_URL) serveUi(join(import.meta.dirname, '../renderer'))

  let db: AppDatabase | null
  try {
    db = await openSettingsDatabase(paths, log, testRecoveryChoice() ?? askWithDialog)
  } catch (error) {
    log.error('database could not be opened', error)
    const message = error instanceof DatabaseError ? error.message : 'The settings database could not be opened.'
    fail('ZE Browser could not start', `${message}\n\nNothing was changed. Data folder:\n${paths.root}`)
    return
  }
  if (!db) {
    app.exit(0)
    return
  }

  try {
    await run(paths, db, log)
  } catch (error) {
    log.error('start-up failed', error)
    db.close()
    fail('ZE Browser could not start', `${error instanceof Error ? error.message : String(error)}\n\nDetails: ${paths.logs}`)
  }
}

async function run(paths: DataPaths, db: AppDatabase, log: Logger): Promise<void> {
  const sessions = new AccountSessions()
  const cleaner = new ProfileCleaner({ browserDir: paths.browser, pending: new PendingDeletions(db), sessions, log })
  const record = await loadWorkspace(db)
  await cleaner.retryPending(new Set(record.accounts.map((account) => account.id)))
  const permissionStore = await PermissionStore.load(db)
  const meta = new MetaStore(db)
  const window = createMainWindow({
    preload: join(import.meta.dirname, '../preload/index.cjs'),
    theme: record.settings.theme,
    state: await meta.getJson<WindowState>('windowState'),
    devTools: !app.isPackaged,
  })
  const ui: WebContents = window.webContents

  let publisher: StatePublisher | null = null
  let workspace: WorkspaceService | null = null
  let notifications: AccountNotifications | null = null
  const changed = () => publisher?.schedule()
  const notify = (notice: Notice) => {
    if (!ui.isDestroyed()) ui.send(IPC_CHANNELS.notice, notice)
  }
  const sendIntent = (intent: ShortcutIntent) => {
    if (ui.isDestroyed()) return
    if (needsUiFocus(intent)) ui.focus()
    ui.send(IPC_CHANNELS.intent, intent)
  }

  const permissions = new PermissionController({
    store: permissionStore,
    log,
    newPromptId: () => newId('prompt'),
    beforeRemember: () => workspace?.saveIfDirty(),
    allowsNotifications: (accountId) => workspace?.allowsNotificationPopups(accountId) ?? false,
    hasNotificationBridge: (contents) => notifications?.isRegistered(contents) ?? false,
    onChange: changed,
  })
  const downloads = new DownloadManager({
    // Automated tests save downloads to a disposable folder instead of the user's Downloads.
    downloadsDir: () => (TEST_MODE && process.env.ZE_DOWNLOADS_DIR ? process.env.ZE_DOWNLOADS_DIR : app.getPath('downloads')),
    newId: () => newId('dl'),
    onChange: changed,
    notify,
    log,
  })
  const adblock = new AdblockService({
    cacheDir: paths.adblock,
    log,
    onChange: changed,
    onBlocked: () => workspace?.addBlocked(1),
    // Automated tests use a tiny local filter list instead of downloading the real ones.
    listUrls: TEST_MODE && process.env.ZE_ADBLOCK_LISTS ? process.env.ZE_ADBLOCK_LISTS.split(',') : undefined,
    redirectResources: !(TEST_MODE && process.env.ZE_ADBLOCK_LISTS),
  })
  sessions.use((ses, accountId) => permissions.configure(ses, accountId))
  sessions.use((ses, accountId) => downloads.configure(ses, accountId))
  sessions.use((ses) => adblock.configure(ses))

  const engine = new ViewEngine({
    window,
    sessions,
    log,
    newTabId: () => newId('tab'),
    allowDevTools: !app.isPackaged,
    deleteAccountData: (accountId) => {
      permissions.forgetAccount(accountId)
      cleaner.deleteAccountData(accountId)
    },
    clearAccountData: (accountId, scope) => cleaner.clearSiteData(accountId, scope),
    isDownloading: (accountId) => downloads.isDownloading(accountId),
    isCapturing: (accountId) => permissions.isCapturing(accountId),
    pageReset: (id) => permissions.pageReset(id),
    pageGone: (id) => {
      permissions.dropForPage(id)
      notifications?.pageGone(id)
    },
    askExternal: (contents, accountId, url) =>
      permissions.askExternal(contents, accountId, originOf(contents.getURL()), url, (allow) => {
        if (allow) void shell.openExternal(url)
      }),
    onIntent: sendIntent,
    onChange: changed,
    onSnapshot: (snapshot) => {
      if (!ui.isDestroyed()) ui.send(IPC_CHANNELS.snapshot, snapshot)
    },
  })

  const service = new WorkspaceService({
    initial: record,
    engine,
    repository: new SqliteWorkspaceRepository(db),
    clock: { now: () => Date.now() },
    newId: (prefix) => newId(prefix),
  })
  workspace = service
  engine.setEvents(service)
  const accountNotifications = new AccountNotifications({
    window,
    preload: join(import.meta.dirname, '../preload/notifications.cjs'),
    dataRoot: paths.root,
    meta,
    log,
    account: (id) => service.getAccount(id),
    canNotify: (contents, accountId, origin) => permissions.canNotify(contents, accountId, origin),
    allowsPopups: (accountId) => service.allowsNotificationPopups(accountId),
    tabOf: (contents) => engine.tabOf(contents),
    activate: (accountId, tabId) => {
      const account = service.getAccount(accountId)
      const group = service.getConfig().groups.find((item) => item.id === account?.groupId)
      if (group?.collapsed) service.toggleGroup(group.id)
      service.selectAccount(accountId)
      if (tabId && service.accountOfTab(tabId) === accountId) service.selectTab(accountId, tabId)
      sendIntent({ type: 'show-browser' })
    },
    onChange: changed,
    notify: (message) => notify({ message, tone: 'error' }),
  })
  notifications = accountNotifications
  sessions.use((ses, accountId) => accountNotifications.configure(ses, accountId))
  await accountNotifications.initialize()
  const backups = new BackupService({ window, workspace: service, backupsDir: paths.backups, newToken: () => newId('import'), log })
  const updates = new UpdateService({
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    paths,
    source: new GitHubUpdateSource(TEST_MODE ? process.env.ZE_UPDATE_TEST_SERVER : undefined),
    log,
    onChange: changed,
    isBusy: () =>
      sessions.all().some(([accountId]) => {
        const activity = engine.activity(accountId)
        return activity.capturing || activity.downloading
      }),
    quit: () => {
      engine.prepareForRestart()
      app.quit()
    },
  })
  const updateOutcome = updates.consumeOutcome()

  const appInfo: AppInfo = {
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    dataDir: paths.root,
    portable: paths.profile === 'portable',
  }
  const statePublisher = new StatePublisher(
    () => (ui.isDestroyed() ? null : ui),
    (includeConfig) => ({
      configRevision: service.getConfigRevision(),
      config: includeConfig ? service.getConfig() : undefined,
      runtime: service.getRuntime(),
      downloads: downloads.list(),
      prompts: permissions.list(),
      permissions: permissionStore.list(),
      find: engine.getFind(),
      zoomPercent: engine.zoomPercent(),
      fullscreen: !window.isDestroyed() && window.isFullScreen(),
      adblock: adblock.state(),
      notificationStatus: accountNotifications.status(),
      updates: updates.state(),
      app: appInfo,
    }),
    () => service.getConfigRevision(),
  )
  publisher = statePublisher

  const copies = new AutomaticCopies({ sqlite: db.sqlite, dir: automaticCopiesDir(paths.backups), log })
  let copiedRevision = service.getConfigRevision()
  if (record.accounts.length > 0) copies.ensureOne()

  let saveTimer: NodeJS.Timeout | null = null
  const save = () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = null
    try {
      service.saveIfDirty()
      if (service.getConfigRevision() !== copiedRevision) {
        copiedRevision = service.getConfigRevision()
        copies.noteChange()
      }
    } catch (error) {
      log.error('saving the workspace failed', error)
      notify({ message: 'Your latest changes could not be saved. Details are in the log file.', tone: 'error' })
    }
  }
  service.onChange((change) => {
    accountNotifications.reconcile()
    statePublisher.schedule()
    if ((change.persist || change.config) && !saveTimer) saveTimer = setTimeout(save, SAVE_DELAY_MS)
  })
  service.onSettingsChanged((settings, previous) => {
    if (settings.theme !== previous.theme && !window.isDestroyed()) {
      window.setTitleBarOverlay(titleBarOverlay(settings.theme))
      window.setBackgroundColor(windowBackground(settings.theme))
    }
    if (settings.adblock !== previous.adblock) adblock.setEnabled(settings.adblock)
  })
  adblock.setEnabled(record.settings.adblock)

  const uiOrigin = DEV_RENDERER_URL ? new URL(DEV_RENDERER_URL).origin : UI_ORIGIN
  const isTrustedSender = (event: IpcMainInvokeEvent) => {
    const frame = event.senderFrame
    return event.sender === ui && frame !== null && frame === ui.mainFrame && frame.url.startsWith(`${uiOrigin}/`)
  }
  const handlers: CommandHandlers = {
    'state:get': () => statePublisher.full(),
    'account:select': ({ accountId }) => service.selectAccount(accountId),
    'account:add': ({ draft }) => ({ accountId: service.addAccount(draft) }),
    'account:update': ({ accountId, patch }) => service.updateAccount(accountId, patch),
    'account:delete': ({ accountId }) => service.deleteAccount(accountId),
    'account:move': ({ accountId, delta }) => service.moveAccount(accountId, delta),
    'account:moveToGroup': ({ accountId, groupId }) => service.moveAccountToGroup(accountId, groupId),
    'account:sleep': ({ accountId }) => service.sleepAccount(accountId),
    'account:sleepAllBackground': () => service.sleepAllBackground(),
    'account:markRead': ({ accountId }) => service.markRead(accountId),
    'account:clearData': ({ accountId, scope }) => service.clearAccountData(accountId, scope),
    'group:add': ({ name }) => ({ groupId: service.addGroup(name) }),
    'group:rename': ({ groupId, name }) => service.renameGroup(groupId, name),
    'group:toggle': ({ groupId }) => service.toggleGroup(groupId),
    'group:move': ({ groupId, delta }) => service.moveGroup(groupId, delta),
    'group:delete': ({ groupId, mode }) => service.deleteGroup(groupId, mode),
    'settings:update': ({ patch }) => service.updateSettings(patch),
    'tab:select': ({ accountId, tabId }) => service.selectTab(accountId, tabId),
    'tab:open': ({ accountId, url, background }) => void service.openTab(accountId, url, { background }),
    'tab:close': ({ accountId, tabId }) => service.closeTab(accountId, tabId),
    'tab:reopen': ({ accountId }) => service.reopenClosedTab(accountId),
    'tab:navigate': ({ accountId, tabId, input }) => service.navigate(accountId, tabId, input),
    'tab:back': ({ accountId, tabId }) => service.goBack(accountId, tabId),
    'tab:forward': ({ accountId, tabId }) => service.goForward(accountId, tabId),
    'tab:reload': ({ accountId, tabId }) => service.reload(accountId, tabId),
    'tab:stop': ({ accountId, tabId }) => service.stop(accountId, tabId),
    'tab:home': ({ accountId, tabId }) => service.goHome(accountId, tabId),
    'view:layout': ({ bounds, overlay, snapshot }) => engine.setLayout(bounds, overlay, snapshot),
    'view:focusPage': () => engine.focusShownPage(),
    'find:query': ({ text, forward, findNext }) => engine.findInPage(text, forward, findNext),
    'find:stop': () => engine.stopFind(),
    'zoom:change': ({ action }) => engine.zoomShown(action),
    'window:toggleFullscreen': () => window.setFullScreen(!window.isFullScreen()),
    'prompt:respond': ({ promptId, allow, remember }) => permissions.respond(promptId, allow, remember),
    'screen:sources': ({ promptId }) => permissions.screenSources(promptId),
    'screen:share': ({ promptId, sourceId, audio }) => permissions.shareScreen(promptId, sourceId, audio),
    'permissions:revoke': ({ accountId, origin, permission }) => {
      permissions.revoke(accountId, origin, permission)
      if (permission === 'notifications') accountNotifications.revoke(accountId, origin)
      changed()
    },
    'notifications:enableWindows': () => accountNotifications.enableWindows(),
    'notifications:disableWindows': () => accountNotifications.disableWindows(),
    'download:open': ({ downloadId }) => downloads.open(downloadId),
    'download:showInFolder': ({ downloadId }) => downloads.showInFolder(downloadId),
    'download:cancel': ({ downloadId }) => downloads.cancel(downloadId),
    'download:clear': () => downloads.clear(),
    'backup:export': () => backups.exportToFile(),
    'backup:chooseImport': () => backups.chooseImport(),
    'backup:applyImport': ({ token }) => backups.applyImport(token),
    'adblock:update': () => adblock.update(),
    'performance:memory': () =>
      memoryUsage(
        app.getAppMetrics().map((metric) => ({ pid: metric.pid, kilobytes: metric.memory.privateBytes ?? metric.memory.workingSetSize })),
        engine.accountProcesses(),
      ),
    'app:openDataFolder': async () => {
      await shell.openPath(paths.root)
    },
    'updates:check': () => updates.check(),
    'updates:install': () => updates.install(),
    'updates:openRelease': async () => {
      await shell.openExternal(updates.releasePage())
    },
  }
  registerCommandServer({
    isTrustedSender,
    handlers,
    isUserError: (error): error is Error =>
      error instanceof WorkspaceError || error instanceof NotificationSetupError || error instanceof UpdateError,
    log,
  })

  window.on('enter-full-screen', changed)
  window.on('leave-full-screen', changed)
  const saveWindowState = () => {
    if (!window.isDestroyed() && db.sqlite.isOpen) meta.setJson('windowState', captureWindowState(window))
  }
  window.on('close', saveWindowState)
  window.once('ready-to-show', () => window.show())
  ui.on('render-process-gone', (_event, details) => {
    log.error(`the app window's renderer ended (${details.reason}); reloading`)
    if (!window.isDestroyed()) window.reload()
  })
  app.on('second-instance', () => {
    if (window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })

  await window.loadURL(DEV_RENDERER_URL ?? `${UI_ORIGIN}/index.html`)
  service.start()
  log.info('ui-ready')
  if (updateOutcome) notify({ message: updateOutcome.message, tone: updateOutcome.status === 'updated' ? 'success' : 'error' })

  const sleepTimer = setInterval(() => {
    const slept = service.sleepIdleAccounts()
    if (slept.length > 0) log.info(`put ${slept.length} idle account(s) to sleep`)
  }, SLEEP_CHECK_MS)

  let closing = false
  const shutdown = async () => {
    clearInterval(sleepTimer)
    statePublisher.dispose()
    saveWindowState()
    save()
    try {
      await Promise.race([Promise.all([sessions.flushAll(), copies.flush()]), new Promise((resolve) => setTimeout(resolve, 3000))])
    } catch (error) {
      log.warn('flushing website data failed', error)
    }
    accountNotifications.dispose()
    db.close()
    log.info('ZE Browser closed')
  }
  app.on('before-quit', (event) => {
    if (closing) return
    closing = true
    event.preventDefault()
    void shutdown().finally(() => app.quit())
  })
  // Windows shutdown, restart or sign-out: save synchronously while the process is still alive.
  window.on('session-end', () => {
    saveWindowState()
    save()
    db.close()
  })
  app.on('window-all-closed', () => app.quit())
}
