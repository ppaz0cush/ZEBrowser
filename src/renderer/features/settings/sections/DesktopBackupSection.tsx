import { CircleAlert, CircleCheck, Download, FileUp } from 'lucide-react'
import { useState } from 'react'
import { pluralize } from '@core/domain/identity'
import type { ImportChoice } from '@core/ipc/contract'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { bridge } from '@/platform/bridge'
import { useUi } from '@/state/ui-store'
import { useWorkspace } from '@/state/workspace-store'
import { SectionTitle, SettingGroup, SettingRow } from '../SettingRow'
import { Messages } from './BackupMessages'

type Ready = Extract<ImportChoice, { status: 'ready' }>
type Invalid = Extract<ImportChoice, { status: 'invalid' }>

export function DesktopBackupSection() {
  const groups = useWorkspace((state) => state.groups)
  const accounts = useWorkspace((state) => state.accounts)
  const { toast, closeSettings } = useUi.getState()
  const [choice, setChoice] = useState<Ready | Invalid | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    try {
      await action()
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const exportConfig = () =>
    run(async () => {
      const result = await bridge!.invoke('backup:export', {})
      if (result.status === 'saved') toast(`Configuration exported to ${result.fileName ?? 'the chosen file'}`, 'success')
    })

  const chooseFile = () =>
    run(async () => {
      const result = await bridge!.invoke('backup:chooseImport', {})
      if (result.status !== 'cancelled') setChoice(result)
    })

  const applyImport = (ready: Ready) =>
    run(async () => {
      await bridge!.invoke('backup:applyImport', { token: ready.token })
      setChoice(null)
      closeSettings()
      toast(`Imported ${pluralize(ready.accounts, 'account')}`, 'success')
    })

  return (
    <>
      <SectionTitle
        title="Backup and restore"
        description="A backup contains your groups, accounts (names, home pages, colours, pictures) and settings. Logins, cookies, passwords and history are never exported — after importing on another computer you sign in to each account again."
      />
      <SettingGroup>
        <SettingRow
          label="Export configuration"
          description={`${pluralize(groups.length, 'group')}, ${pluralize(accounts.length, 'account')} and your settings as a .json file.`}
        >
          <Button variant="outline" size="sm" onClick={exportConfig} disabled={busy || accounts.length === 0} data-testid="export-config">
            <Download /> Export…
          </Button>
        </SettingRow>
        <SettingRow
          label="Import configuration"
          description="Choose a file; you see a preview before anything changes. A copy of your current configuration is saved automatically first."
        >
          <Button variant="outline" size="sm" onClick={chooseFile} disabled={busy} data-testid="import-config">
            <FileUp /> Choose file…
          </Button>
        </SettingRow>
      </SettingGroup>

      {choice && (
        <section className="rounded-lg border border-line bg-raised p-4" data-testid="import-preview" aria-live="polite">
          <div className="flex items-center gap-2 pb-3 text-title font-semibold">
            {choice.status === 'ready' ? <CircleCheck className="size-5 text-audio" /> : <CircleAlert className="size-5 text-unread" />}
            {choice.status === 'ready' ? 'Ready to import' : 'This file cannot be imported'}
            <span className="truncate text-label font-normal text-fg-subtle">{choice.fileName}</span>
          </div>
          {choice.status === 'ready' ? (
            <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 pb-3 text-ui">
                <dt className="text-fg-muted">Groups</dt>
                <dd>{choice.groups}</dd>
                <dt className="text-fg-muted">Accounts</dt>
                <dd>{choice.accounts}</dd>
                <dt className="text-fg-muted">Exported</dt>
                <dd>{choice.exportedAt ? new Date(choice.exportedAt).toLocaleString() : 'unknown'}</dd>
                <dt className="text-fg-muted">Stay signed in</dt>
                <dd>{pluralize(choice.keptSignedIn, 'account')} already on this computer</dd>
              </dl>
              {choice.warnings.length > 0 && <Messages tone="warning" items={choice.warnings} />}
              <div className="flex gap-2 pt-2">
                <Button onClick={() => setConfirming(true)} disabled={busy}>
                  Replace current configuration…
                </Button>
                <Button variant="ghost" onClick={() => setChoice(null)}>
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <>
              <Messages tone="error" items={choice.errors} />
              <div className="pt-3">
                <Button variant="ghost" onClick={() => setChoice(null)}>
                  Close
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-heading">Replace your current configuration?</AlertDialogTitle>
            <AlertDialogDescription className="text-ui text-fg-muted" asChild>
              <ul className="flex list-disc flex-col gap-1.5 pl-4">
                <li>
                  Your {pluralize(groups.length, 'group')} and {pluralize(accounts.length, 'account')} are replaced by the{' '}
                  {choice?.status === 'ready' ? pluralize(choice.accounts, 'account') : ''} in the file.
                </li>
                {choice?.status === 'ready' && choice.removedAccounts.length > 0 && (
                  <li>
                    Removed together with their saved logins: <b className="text-fg">{choice.removedAccounts.join(', ')}</b>.
                  </li>
                )}
                <li>A copy of your current configuration is saved in the backups folder first.</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction data-testid="confirm-import" onClick={() => choice?.status === 'ready' && void applyImport(choice)}>
              Replace configuration
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
