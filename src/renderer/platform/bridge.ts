import type { ZeBridge } from '@core/ipc/contract'

declare global {
  interface Window {
    /** Provided by the desktop app's preload script; absent in the browser mock mode. */
    ze?: ZeBridge
  }
}

/** Bridge to the desktop app's main process, or null in the browser-only mock mode. */
export const bridge: ZeBridge | null = typeof window !== 'undefined' && window.ze ? window.ze : null

/** Running inside the desktop app with real websites. */
export const isDesktop = bridge !== null

/** Running in the browser with synthetic accounts and simulated websites (UI review and UI tests). */
export const isMockMode = !isDesktop
