import { ArrowDownToLine, FolderOpen, X } from 'lucide-react'
import { pluralize } from '@core/domain/identity'
import type { DownloadInfo } from '@core/ipc/contract'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { bridge } from '@/platform/bridge'
import { useBrowserState } from '@/platform/browser-state'
import { IconButton } from './IconButton'

function progress(item: DownloadInfo): string {
  if (item.state === 'completed') return 'Done'
  if (item.state === 'cancelled') return 'Cancelled'
  if (item.state === 'interrupted') return 'Failed'
  if (item.totalBytes > 0) return `${Math.floor((item.receivedBytes / item.totalBytes) * 100)}%`
  return `${(item.receivedBytes / 1024 / 1024).toFixed(1)} MB`
}

/** Downloads of all accounts: progress, open, show in folder, cancel. Hidden until the first download. */
export function DownloadsButton() {
  const downloads = useBrowserState((state) => state.downloads)
  if (downloads.length === 0) return null
  const active = downloads.filter((item) => item.state === 'progressing').length
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          label={active ? `Downloads (${active} in progress)` : 'Downloads'}
          data-testid="downloads-button"
          className={cn('w-auto gap-1 px-1.5', active && 'text-primary')}
        >
          <ArrowDownToLine className="size-4" />
          {active > 0 && <span className="text-caption font-medium tabular-nums">{active}</span>}
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="text-caption text-fg-subtle">Downloads · saved to your Downloads folder</DropdownMenuLabel>
        {downloads.map((item) => (
          <DropdownMenuItem
            key={item.id}
            className="flex items-center gap-2"
            disabled={item.state !== 'completed' && item.state !== 'progressing'}
            onSelect={() => void bridge?.invoke(item.state === 'completed' ? 'download:open' : 'download:cancel', { downloadId: item.id })}
            data-testid="download-item"
          >
            <span className="min-w-0 flex-1 truncate">{item.fileName}</span>
            <span className="shrink-0 text-caption text-fg-subtle tabular-nums">{progress(item)}</span>
            {item.state === 'progressing' ? (
              <X className="size-3.5 text-fg-subtle" aria-label="Cancel" />
            ) : (
              item.state === 'completed' && (
                <button
                  type="button"
                  aria-label={`Show ${item.fileName} in folder`}
                  title="Show in folder"
                  className="text-fg-subtle hover:text-fg"
                  onClick={(event) => {
                    event.preventDefault()
                    void bridge?.invoke('download:showInFolder', { downloadId: item.id })
                  }}
                >
                  <FolderOpen className="size-3.5" />
                </button>
              )
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void bridge?.invoke('download:clear', {})} disabled={downloads.length === active}>
          Clear list ({pluralize(downloads.length - active, 'finished download')})
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Shown only when the page is zoomed; click resets to 100 %. */
export function ZoomButton() {
  const zoom = useBrowserState((state) => state.zoomPercent)
  if (zoom === 100) return null
  return (
    <IconButton
      label="Reset zoom"
      shortcut="Ctrl+0"
      className="w-auto px-1.5 text-caption font-medium tabular-nums"
      onClick={() => void bridge?.invoke('zoom:change', { action: 'reset' })}
    >
      {zoom}%
    </IconButton>
  )
}
