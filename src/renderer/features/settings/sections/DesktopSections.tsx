import { useState } from 'react'
import { Bell, Download, ExternalLink, FolderOpen, RefreshCw, Trash2 } from 'lucide-react'
import { hostOf } from '@core/domain/navigation'
import { Button } from '@/components/ui/button'
import { bridge } from '@/platform/bridge'
import { useBrowserState } from '@/platform/browser-state'
import { useWorkspace } from '@/state/workspace-store'
import { SectionTitle, SettingGroup, SettingRow } from '../SettingRow'

const PERMISSION_LABELS: Record<string, string> = {
  notifications: 'Notifications',
  'media:audio': 'Microphone',
  'media:video': 'Camera',
  geolocation: 'Location',
  'clipboard-read': 'Read clipboard',
}

export function WindowsNotificationRow() {
  const status = useBrowserState((state) => state.notificationStatus)
  const portable = useBrowserState((state) => state.app?.portable)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (!bridge) return
    setBusy(true)
    setError(null)
    try {
      await bridge.invoke(status.windowsRegistered ? 'notifications:disableWindows' : 'notifications:enableWindows', {})
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Windows notification setup failed.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <SettingRow
      label="Windows notifications"
      description={
        error ??
        (status.windowsRegistered
          ? 'Enabled for this portable copy. Windows notification settings still control banners.'
          : 'Optional: create a Start Menu shortcut so Windows can deliver account notifications. No installation or administrator rights. Use the portable build.')
      }
    >
      <Button variant="outline" size="sm" disabled={busy || !portable || !status.supported} onClick={() => void toggle()}>
        <Bell /> {status.windowsRegistered ? 'Remove notification shortcut' : 'Enable Windows notifications'}
      </Button>
    </SettingRow>
  )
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
  const updates = useBrowserState((state) => state.updates)
  const [error, setError] = useState<string | null>(null)
  const busy = updates.status === 'checking' || updates.status === 'downloading' || updates.status === 'installing'
  const available = updates.status === 'available'
  const perform = async (install: boolean) => {
    if (!bridge) return
    setError(null)
    try {
      await bridge.invoke(install ? 'updates:install' : 'updates:check', {})
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The update request failed.')
    }
  }
  const updateMessage =
    updates.status === 'no-release'
      ? 'No stable release has been published yet.'
      : updates.status === 'checking'
        ? 'Checking GitHub Releases...'
        : updates.status === 'current'
          ? `Latest stable version: ${updates.latestVersion}. Your version is up to date or newer.`
          : updates.status === 'available'
            ? `Version ${updates.version} is available (${(updates.totalBytes / 1024 / 1024).toFixed(1)} MB). Save your website work before restarting.`
            : updates.status === 'downloading'
              ? `Downloading ${updates.version}: ${(updates.receivedBytes / 1024 / 1024).toFixed(1)} of ${(updates.totalBytes / 1024 / 1024).toFixed(1)} MB.`
              : updates.status === 'installing'
                ? 'Closing safely and installing. ZE Browser will restart; your data is kept.'
                : updates.status === 'error'
                  ? updates.message
                  : 'Checks GitHub Releases only when you click. No automatic checks or downloads.'
  if (!app) return null
  return (
    <>
      <SettingRow label={`ZE Browser ${app.version}`} description={`Electron ${app.electron} · Chromium ${app.chrome}`} />
      <SettingRow label="Updates" description={error ?? updateMessage}>
        <div className="flex gap-2">
          {available && (
            <Button variant="outline" size="sm" disabled={!updates.canInstall} onClick={() => void perform(true)}>
              <Download /> Download and restart
            </Button>
          )}
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void perform(false)}>
            <RefreshCw /> {updates.status === 'error' ? 'Try again' : 'Check for updates'}
          </Button>
        </div>
      </SettingRow>
      {available && !updates.canInstall && (
        <SettingRow
          label="Portable build required"
          description="Install updates from the portable app with its default data folder, not the development server or unpacked build."
        />
      )}
      <SettingRow label="Release notes" description="Official releases and downloads on GitHub.">
        <Button variant="ghost" size="sm" onClick={() => void bridge?.invoke('updates:openRelease', {})}>
          <ExternalLink /> Open release page
        </Button>
      </SettingRow>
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
        description="No account, no cloud sync and no usage statistics. Only the websites you open, adblock filter downloads, and update checks/downloads you explicitly start."
      />
    </>
  )
}
