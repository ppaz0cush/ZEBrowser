import { ExternalLink, ShieldQuestion } from 'lucide-react'
import { useState } from 'react'
import { hostOf } from '@core/domain/navigation'
import { Button } from '@/components/ui/button'
import { bridge } from '@/platform/bridge'
import { useBrowserState } from '@/platform/browser-state'
import { useWorkspace } from '@/state/workspace-store'

/**
 * Questions from websites of the active account: permission requests (notifications, camera …)
 * and links that would open another application. Nothing is allowed without an answer.
 */
export function PromptBar() {
  const prompts = useBrowserState((state) => state.prompts)
  const activeAccountId = useWorkspace((state) => state.activeAccountId)
  const [remember, setRemember] = useState(true)
  // Screen-sharing requests are answered in the screen picker dialog.
  const prompt = prompts.find((item) => item.accountId === activeAccountId && item.kind !== 'screen')
  if (!prompt) return null
  const respond = (allow: boolean) => void bridge?.invoke('prompt:respond', { promptId: prompt.id, allow, remember })
  const site = hostOf(prompt.origin)
  return (
    <div
      className="flex min-h-10 shrink-0 items-center gap-3 border-b border-line bg-raised px-3 py-1.5 text-ui"
      role="alertdialog"
      aria-label="Website request"
      data-testid="prompt-bar"
    >
      {prompt.kind === 'permission' ? (
        <>
          <ShieldQuestion className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="font-semibold">{site}</b> wants to {prompt.description}.
          </span>
          <label className="flex shrink-0 items-center gap-1.5 text-label text-fg-muted">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
            Remember for this website
          </label>
          <Button size="sm" onClick={() => respond(true)} data-testid="prompt-allow">
            Allow
          </Button>
          <Button size="sm" variant="outline" onClick={() => respond(false)} data-testid="prompt-block">
            Block
          </Button>
        </>
      ) : prompt.kind === 'external' ? (
        <>
          <ExternalLink className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <b className="font-semibold">{site || 'This page'}</b> wants to open a{' '}
            <b className="font-semibold">{prompt.protocol.replace(/:$/u, '')}</b> link in another application:{' '}
            <span className="text-fg-muted">{prompt.url}</span>
          </span>
          <Button size="sm" onClick={() => respond(true)} data-testid="prompt-allow">
            Open
          </Button>
          <Button size="sm" variant="outline" onClick={() => respond(false)} data-testid="prompt-block">
            Cancel
          </Button>
        </>
      ) : null}
    </div>
  )
}
