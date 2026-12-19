import { create } from 'zustand'
import type { AdblockState, AppInfo, DownloadInfo, FindState, PermissionDecision, PromptInfo } from '@core/ipc/contract'
import type { DesktopNotificationStatus } from '@core/ipc/notifications'
import type { UpdateState } from '@core/ipc/updates'

/** Desktop-only state pushed by the main process (empty defaults in mock mode). */
export interface BrowserState {
  downloads: DownloadInfo[]
  prompts: PromptInfo[]
  permissions: PermissionDecision[]
  find: FindState | null
  /** Find bar opened by the user (it may have no query yet). */
  findOpen: boolean
  zoomPercent: number
  fullscreen: boolean
  adblock: AdblockState
  app: AppInfo | null
  notificationStatus: DesktopNotificationStatus
  updates: UpdateState
}

export const useBrowserState = create<BrowserState>()(() => ({
  downloads: [],
  prompts: [],
  permissions: [],
  find: null,
  findOpen: false,
  zoomPercent: 100,
  fullscreen: false,
  adblock: { status: 'active', listsUpdatedAt: null },
  app: null,
  notificationStatus: { supported: false, windowsRegistered: false },
  updates: { status: 'idle', canInstall: false },
}))
