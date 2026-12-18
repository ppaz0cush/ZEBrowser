import type { WebContents } from 'electron'
import { IPC_CHANNELS } from '@core/ipc/channels'
import type { AppState } from '@core/ipc/contract'

export type StateBuilder = (includeConfig: boolean) => Omit<AppState, 'revision'>

/**
 * Pushes the app state to the UI, coalescing bursts of changes (page loads produce many) into
 * at most one message per interval. Groups, accounts and settings (which include avatar
 * images) are only sent when they changed.
 */
export class StatePublisher {
  private timer: NodeJS.Timeout | null = null
  private revision = 0
  private sentConfigRevision = -1

  constructor(
    private readonly target: () => WebContents | null,
    private readonly build: StateBuilder,
    private readonly getConfigRevision: () => number,
    private readonly intervalMs = 40,
  ) {}

  schedule(): void {
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      this.send()
    }, this.intervalMs)
  }

  /** Complete state for a UI that (re)loads. */
  full(): AppState {
    this.revision += 1
    this.sentConfigRevision = this.getConfigRevision()
    return { revision: this.revision, ...this.build(true) }
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private send(): void {
    const contents = this.target()
    if (!contents || contents.isDestroyed() || contents.isLoading()) {
      // The UI asks for the full state once it has loaded.
      return
    }
    const configRevision = this.getConfigRevision()
    const includeConfig = configRevision !== this.sentConfigRevision
    this.revision += 1
    contents.send(IPC_CHANNELS.state, { revision: this.revision, ...this.build(includeConfig) })
    this.sentConfigRevision = configRevision
  }
}
