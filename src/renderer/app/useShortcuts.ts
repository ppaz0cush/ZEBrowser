import { useEffect } from 'react'
import { matchShortcut } from '@core/shortcuts'
import { executeIntent } from './intents'

/** Global keyboard shortcuts while the app's own UI has focus (see SHORTCUTS for the list). */
export function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const ctrl = event.ctrlKey || event.metaKey
      // The app owns these keys: never let the window close, reload or open another window.
      if (event.key === 'F5' || (ctrl && ['w', 't', 'r', 'l', 'n'].includes(event.key.toLowerCase()))) event.preventDefault()
      const intent = matchShortcut({ key: event.key, ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey, meta: event.metaKey })
      if (intent && executeIntent(intent)) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
