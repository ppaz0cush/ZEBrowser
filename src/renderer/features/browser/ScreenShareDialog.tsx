import { AppWindow, LoaderCircle, Monitor, MonitorUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { hostOf } from '@core/domain/navigation'
import type { PromptInfo, ScreenSource } from '@core/ipc/contract'
import { cn } from '@/lib/utils'
import { bridge } from '@/platform/bridge'
import { useBrowserState } from '@/platform/browser-state'
import { useAccount } from '@/state/selectors'

type ScreenPrompt = Extract<PromptInfo, { kind: 'screen' }>

/** Screen picker for a website's screen-sharing request: nothing is shared without a choice. */
export function ScreenShareDialog() {
  const prompt = useBrowserState((state) => state.prompts.find((item): item is ScreenPrompt => item.kind === 'screen'))
  if (!prompt || !bridge) return null
  return <ScreenPicker key={prompt.id} prompt={prompt} />
}

function ScreenPicker({ prompt }: { prompt: ScreenPrompt }) {
  const account = useAccount(prompt.accountId)
  const [sources, setSources] = useState<ScreenSource[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [audio, setAudio] = useState(false)

  useEffect(() => {
    let active = true
    void bridge
      ?.invoke('screen:sources', { promptId: prompt.id })
      .then((list) => {
        if (active) setSources(list)
      })
      .catch(() => {
        if (active) setSources([])
      })
    return () => {
      active = false
    }
  }, [prompt.id])

  const answer = (sourceId: string | null) => void bridge?.invoke('screen:share', { promptId: prompt.id, sourceId, audio })
  const groups = [
    { kind: 'screen' as const, title: 'Entire screen', icon: Monitor },
    { kind: 'window' as const, title: 'Window', icon: AppWindow },
  ]

  return (
    <Dialog open onOpenChange={(open) => !open && answer(null)}>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-3xl" data-testid="screen-picker">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-heading">
            <MonitorUp className="size-5 text-primary" aria-hidden />
            Share your screen with {hostOf(prompt.origin) || 'this website'}?
          </DialogTitle>
          <DialogDescription className="text-ui text-fg-muted">
            {account ? `Requested in the account “${account.name}”. ` : ''}The website sees everything on the screen or window you choose
            until you stop sharing on the website or close the page.
          </DialogDescription>
        </DialogHeader>
        {sources === null ? (
          <div className="flex items-center gap-2 py-8 text-ui text-fg-muted">
            <LoaderCircle className="size-4 animate-spin" /> Looking for screens and windows…
          </div>
        ) : sources.length === 0 ? (
          <p className="py-8 text-ui text-fg-muted">No screen or window can be shared right now.</p>
        ) : (
          groups.map(({ kind, title, icon: Icon }) => {
            const items = sources.filter((source) => source.kind === kind)
            if (items.length === 0) return null
            return (
              <section key={kind} className="flex flex-col gap-2" aria-label={title}>
                <h3 className="text-label font-semibold tracking-wide text-fg-subtle uppercase">{title}</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={title}>
                  {items.map((source) => (
                    <button
                      key={source.id}
                      type="button"
                      role="radio"
                      aria-checked={selected === source.id}
                      onClick={() => setSelected(source.id)}
                      onDoubleClick={() => answer(source.id)}
                      className={cn(
                        'flex flex-col gap-1.5 rounded-md border border-line p-1.5 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/40',
                        selected === source.id && 'border-primary bg-hover',
                      )}
                      data-testid="screen-source"
                    >
                      <span className="flex aspect-video items-center justify-center overflow-hidden rounded bg-canvas">
                        {source.thumbnail ? (
                          <img src={source.thumbnail} alt="" className="size-full object-contain" draggable={false} />
                        ) : (
                          <Icon className="size-6 text-fg-subtle" aria-hidden />
                        )}
                      </span>
                      <span className="truncate text-label">{source.name}</span>
                    </button>
                  ))}
                </div>
              </section>
            )
          })
        )}
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <label className="flex items-center gap-1.5 text-label text-fg-muted">
            <input type="checkbox" checked={audio} onChange={(event) => setAudio(event.target.checked)} />
            Also share sound from this computer (if the website asks for it)
          </label>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => answer(null)} data-testid="screen-cancel">
              Cancel
            </Button>
            <Button disabled={!selected} onClick={() => answer(selected)} data-testid="screen-share">
              Share
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
