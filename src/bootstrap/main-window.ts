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

/** Saved bounds if they are still on a connected screen; otherwise a centred default size. */
function initialBounds(state: WindowState | null): Partial<Rectangle> {
  if (state) {
    const visible = screen.getAllDisplays().some((display) => {
      const area = display.workArea
      const overlapX = Math.min(area.x + area.width, state.bounds.x + state.bounds.width) - Math.max(area.x, state.bounds.x)
      const overlapY = Math.min(area.y + area.height, state.bounds.y + state.bounds.height) - Math.max(area.y, state.bounds.y)
      return overlapX >= 120 && overlapY >= 80
    })
    if (visible) return state.bounds
  }
  const area = screen.getPrimaryDisplay().workArea
  const width = Math.min(1440, Math.round(area.width * 0.9))
  const height = Math.min(900, Math.round(area.height * 0.9))
  return { width, height }
}

export function createMainWindow(options: {
  preload: string
  theme: ThemePreference
  state: WindowState | null
  devTools: boolean
}): BrowserWindow {
  const window = new BrowserWindow({
    ...initialBounds(options.state),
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
  if (options.state?.maximized) window.maximize()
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
