import { mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import { BACKUP_LIMITS, createBackup, parseBackup } from '@core/domain/backup'
import type { WorkspaceConfig } from '@core/domain/types'
import type { ImportChoice } from '@core/ipc/contract'
import { WorkspaceError, type WorkspaceService } from '@modules/workspace/workspace-service'
import type { Logger } from '../platform/logger'

const PENDING_TTL_MS = 10 * 60 * 1000
const FILTERS = [{ name: 'ZE Browser configuration', extensions: ['json'] }]

function stamp(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace(/[:T]/gu, '-')
}

/**
 * Configuration export and import (groups, accounts, icons, settings — never logins, cookies or
 * website data). Imports are validated and previewed first, a copy of the current configuration
 * is saved to data/backups before anything changes, and the import is written in one transaction.
 */
export class BackupService {
  private readonly pending = new Map<string, { config: WorkspaceConfig; expires: number }>()

  constructor(
    private readonly deps: {
      window: BrowserWindow
      workspace: WorkspaceService
      backupsDir: string
      newToken: () => string
      log: Logger
    },
  ) {}

  async exportToFile(): Promise<{ status: 'saved' | 'cancelled'; fileName?: string }> {
    const { canceled, filePath } = await dialog.showSaveDialog(this.deps.window, {
      title: 'Export configuration',
      defaultPath: join(app.getPath('documents'), `ze-browser-config-${stamp().slice(0, 10)}.json`),
      filters: FILTERS,
    })
    if (canceled || !filePath) return { status: 'cancelled' }
    const temporary = `${filePath}.tmp`
    await writeFile(temporary, JSON.stringify(createBackup(this.deps.workspace.getConfig()), null, 2), 'utf8')
    await rename(temporary, filePath)
    this.deps.log.info('configuration exported')
    return { status: 'saved', fileName: basename(filePath) }
  }

  async chooseImport(): Promise<ImportChoice> {
    const { canceled, filePaths } = await dialog.showOpenDialog(this.deps.window, {
      title: 'Import configuration',
      properties: ['openFile'],
      filters: FILTERS,
    })
    const file = filePaths[0]
    if (canceled || !file) return { status: 'cancelled' }
    const fileName = basename(file)
    if (statSync(file).size > BACKUP_LIMITS.fileBytes) {
      return { status: 'invalid', fileName, errors: ['The file is too large to be a ZE Browser configuration file.'] }
    }
    const result = parseBackup(await readFile(file, 'utf8'))
    if (!result.ok) return { status: 'invalid', fileName, errors: result.errors }

    const now = Date.now()
    for (const [token, entry] of this.pending) if (entry.expires < now) this.pending.delete(token)
    const token = this.deps.newToken()
    this.pending.set(token, { config: result.config, expires: now + PENDING_TTL_MS })
    const incoming = new Set(result.config.accounts.map((account) => account.id))
    const current = this.deps.workspace.getConfig().accounts
    return {
      status: 'ready',
      token,
      fileName,
      exportedAt: result.preview.exportedAt,
      groups: result.preview.groups,
      accounts: result.preview.accounts,
      warnings: result.warnings,
      keptSignedIn: current.filter((account) => incoming.has(account.id)).length,
      removedAccounts: current.filter((account) => !incoming.has(account.id)).map((account) => account.name),
    }
  }

  applyImport(token: string): { status: 'imported' } {
    const entry = this.pending.get(token)
    if (!entry || entry.expires < Date.now()) throw new WorkspaceError('This import has expired. Choose the file again.')
    this.pending.delete(token)
    this.saveSafetyCopy()
    this.deps.workspace.importConfig(entry.config)
    this.deps.workspace.saveIfDirty()
    this.deps.log.info('configuration imported')
    return { status: 'imported' }
  }

  /** Copy of the current configuration in data/backups, written before an import replaces it. */
  private saveSafetyCopy(): void {
    mkdirSync(this.deps.backupsDir, { recursive: true })
    const target = join(this.deps.backupsDir, `before-import-${stamp()}.json`)
    const temporary = `${target}.tmp`
    writeFileSync(temporary, JSON.stringify(createBackup(this.deps.workspace.getConfig()), null, 2), 'utf8')
    renameSync(temporary, target)
  }
}
