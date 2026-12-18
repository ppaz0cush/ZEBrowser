import { BrowserWindow, screen, type Rectangle, type TitleBarOverlayOptions } from 'electron'
import type { ThemePreference } from '@core/domain/types'

export interface WindowState {
  bounds: Rectangle
  maximized: boolean
}

/** Colours of the title row (tab strip) per theme, matching src/renderer/styles/tokens.css (--chrome, --fg). */
const TITLE_BAR: Record<ThemePreference, { background: string; symbols: string }> = {
  dark: { background: '#0d0e11', symbols: '#eaebee' },
  light: { background: '#e4e6ea', symbols: '#16181d' },
}

/** Height of the tab strip row (--titlebar-h); Windows draws its caption buttons in this row. */
export const TITLE_BAR_HEIGHT = 36

export function titleBarOverlay(theme: ThemePreference): TitleBarOverlayOptions {
  return { color: TITLE_BAR[theme].background, symbolColor: TITLE_BAR[theme].symbols, height: TITLE_BAR_HEIGHT }
}

export function windowBackground(theme: ThemePreference): string {
  return TITLE_BAR[theme].background
}

/** Saved bounds if they are still visible on a connected screen. */
function visibleSavedBounds(state: WindowState | null): Rectangle | null {
  if (!state) return null
  const visible = screen.getAllDisplays().some((display) => {
    const area = display.workArea
    const overlapX = Math.min(area.x + area.width, state.bounds.x + state.bounds.width) - Math.max(area.x, state.bounds.x)
    const overlapY = Math.min(area.y + area.height, state.bounds.y + state.bounds.height) - Math.max(area.y, state.bounds.y)
    return overlapX >= 120 && overlapY >= 80
  })
  return visible ? state.bounds : null
}

function defaultSize(): { width: number; height: number } {
  const area = screen.getPrimaryDisplay().workArea
  return { width: Math.min(1440, Math.round(area.width * 0.9)), height: Math.min(900, Math.round(area.height * 0.9)) }
}

/**
 * Restores saved bounds exactly. With fractional display scaling (for example 110%), Windows
 * rounds DIP sizes so setBounds(size) can produce a window 1-2 px larger; restoring naively makes
 * the window creep a little on every restart. Each dimension is therefore requested with the
 * small adjustment that lands closest to the saved size (measured while the window is hidden).
 */
function restoreBounds(window: BrowserWindow, bounds: Rectangle): void {
  let width = { adjust: 0, error: Number.POSITIVE_INFINITY }
  let height = { adjust: 0, error: Number.POSITIVE_INFINITY }
  for (const shrink of [0, 1, 2, 3, -1]) {
    window.setBounds({ ...bounds, width: bounds.width - shrink, height: bounds.height - shrink })
    const actual = window.getNormalBounds()
    const widthError = Math.abs(actual.width - bounds.width)
    const heightError = Math.abs(actual.height - bounds.height)
    if (widthError < width.error) width = { adjust: shrink, error: widthError }
    if (heightError < height.error) height = { adjust: shrink, error: heightError }
    if (width.error === 0 && height.error === 0) break
  }
  window.setBounds({ ...bounds, width: bounds.width - width.adjust, height: bounds.height - height.adjust })
}

export function createMainWindow(options: {
  preload: string
  theme: ThemePreference
  state: WindowState | null
  devTools: boolean
}): BrowserWindow {
  const saved = visibleSavedBounds(options.state)
  const window = new BrowserWindow({
    ...defaultSize(),
    minWidth: 720,
    minHeight: 480,
    show: false,
    title: 'ZE Browser',
    backgroundColor: windowBackground(options.theme),
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlay(options.theme),
    webPreferences: {
      preload: options.preload,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: false,
      devTools: options.devTools,
      // The UI keeps reflecting page changes while the window is in the background.
      backgroundThrottling: false,
    },
  })
  if (saved) restoreBounds(window, saved)
  if (saved && options.state?.maximized) window.maximize()
  const contents = window.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => event.preventDefault())
  contents.on('will-attach-webview', (event) => event.preventDefault())
  // The app's own UI is never zoomed (pinch or Ctrl+wheel); pages zoom separately.
  contents.on('did-finish-load', () => void contents.setVisualZoomLevelLimits(1, 1).catch(() => {}))
  if (options.devTools) {
    contents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') {
        event.preventDefault()
        contents.toggleDevTools()
      }
    })
  }
  return window
}

export function captureWindowState(window: BrowserWindow): WindowState {
  return { bounds: window.getNormalBounds(), maximized: window.isMaximized() }
}
