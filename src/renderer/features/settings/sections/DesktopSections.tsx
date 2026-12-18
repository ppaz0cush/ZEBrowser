import { FolderOpen, RefreshCw, Trash2 } from 'lucide-react'
import { hostOf } from '@core/domain/navigation'
import { Button } from '@/components/ui/button'
import { bridge } from '@/platform/bridge'
import { useBrowserState } from '@/platform/browser-state'
import { useWorkspace } from '@/state/workspace-store'
import { SectionTitle, SettingGroup, SettingRow } from '../SettingRow'

const PERMISSION_LABELS: Record<string, string> = {
  notifications: 'Notifications',
  media: 'Camera and microphone',
  geolocation: 'Location',
  'clipboard-read': 'Read clipboard',
}

/** Remembered answers to website permission requests, per account. */
export function PermissionsSection() {
  const decisions = useBrowserState((state) => state.permissions)
  const accounts = useWorkspace((state) => state.accounts)
  return (
    <>
      <SectionTitle
        title="Website permissions"
        description="Websites must ask before showing notifications or using your camera, microphone or location. Answers you chose to remember are listed here, separately for each account."
      />
      {decisions.length === 0 && (
        <SettingGroup>
          <SettingRow
            label="No remembered permissions"
            description="When a website asks, your answer appears here if you tick “Remember for this website”."
          />
        </SettingGroup>
      )}
      {accounts
        .filter((account) => decisions.some((decision) => decision.accountId === account.id))
        .map((account) => (
          <SettingGroup key={account.id} title={account.name}>
            {decisions
              .filter((decision) => decision.accountId === account.id)
              .map((decision) => (
                <SettingRow
                  key={`${decision.origin}-${decision.permission}`}
                  label={`${hostOf(decision.origin)} · ${PERMISSION_LABELS[decision.permission] ?? decision.permission}`}
                  description={decision.allow ? 'Allowed' : 'Blocked'}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void bridge?.invoke('permissions:revoke', {
                        accountId: decision.accountId,
                        origin: decision.origin,
                        permission: decision.permission,
                      })
                    }
                  >
                    <Trash2 /> Forget
                  </Button>
                </SettingRow>
              ))}
          </SettingGroup>
        ))}
    </>
  )
}

/** Adblock status shown in Settings › Privacy (desktop app). */
export function AdblockStatusRows() {
  const adblock = useBrowserState((state) => state.adblock)
  const blocked = useWorkspace((state) => state.blockedCount)
  const status =
    adblock.status === 'active'
      ? `Active. Filter lists from ${adblock.listsUpdatedAt ? new Date(adblock.listsUpdatedAt).toLocaleDateString() : 'an unknown date'}; they are updated weekly.`
      : adblock.status === 'loading'
        ? 'Downloading filter lists…'
        : adblock.status === 'unavailable'
          ? (adblock.error ?? 'Filter lists are not available yet.')
          : 'Off.'
  return (
    <>
      <SettingRow label="Status" description={status}>
        <Button
          variant="outline"
          size="sm"
          disabled={adblock.status === 'off' || adblock.status === 'loading'}
          onClick={() => void bridge?.invoke('adblock:update', {})}
        >
          <RefreshCw /> Update now
        </Button>
      </SettingRow>
      <SettingRow label="Blocked since start" description="Ads and trackers blocked since ZE Browser started.">
        <span className="text-ui tabular-nums">{blocked.toLocaleString()}</span>
      </SettingRow>
    </>
  )
}

/** Version and data folder (desktop app). */
export function DesktopAboutRows() {
  const app = useBrowserState((state) => state.app)
  if (!app) return null
  return (
    <>
      <SettingRow label={`ZE Browser ${app.version}`} description={`Electron ${app.electron} · Chromium ${app.chrome}`} />
      <SettingRow
        label="Your data folder"
        description={`${app.dataDir}${app.portable ? ' — portable: keep this folder when you update or move ZE Browser.' : ''}`}
      >
        <Button variant="outline" size="sm" onClick={() => void bridge?.invoke('app:openDataFolder', {})}>
          <FolderOpen /> Open
        </Button>
      </SettingRow>
      <SettingRow
        label="Privacy"
        description="No account, no cloud sync and no usage statistics. Nothing is sent anywhere except to the websites you open (and, for adblock, the filter-list download)."
      />
    </>
  )
}
