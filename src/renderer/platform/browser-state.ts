import { create } from 'zustand'
import type { AdblockState, AppInfo, DownloadInfo, FindState, PermissionDecision, PromptInfo } from '@core/ipc/contract'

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
}))
