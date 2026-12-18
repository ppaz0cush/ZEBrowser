import { useLayoutEffect, useRef } from 'react'
import { bridge } from '@/platform/bridge'
import { selectCovered, useOverlays } from '@/state/overlay'

/**
 * Placeholder for the real web page in the desktop app. The page itself is drawn by the main
 * process exactly over this element; while a menu or dialog is open the page is hidden so the
 * menu is not covered by it.
 */
export function NativeViewHost() {
  const ref = useRef<HTMLDivElement>(null)
  const covered = useOverlays(selectCovered)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !bridge) return
    let frame = 0
    const send = () => {
      frame = 0
      const rect = element.getBoundingClientRect()
      void bridge?.invoke('view:layout', {
        bounds: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
        overlay: covered,
      })
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(send)
    }
    send()
    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      void bridge?.invoke('view:layout', { bounds: null, overlay: covered })
    }
  }, [covered])

  return <div ref={ref} className="h-full w-full" data-testid="web-view-host" />
}
