import { existsSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { backup, DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import { MIGRATIONS, type Migration } from './migrations'
import * as schema from './schema'

export type AppOrm = SqliteRemoteDatabase<typeof schema>

export type DatabaseErrorKind = 'newer-schema' | 'migration-failed' | 'backup-failed' | 'open-failed'

/** The database could not be opened or upgraded. User data is left untouched. */
export class DatabaseError extends Error {
  override readonly name = 'DatabaseError'
  constructor(
    readonly kind: DatabaseErrorKind,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options)
  }
}

export interface OpenDatabaseOptions {
  /** Folder for the copy made before an upgrade. */
  backupsDir: string
  /** Overrides the bundled migrations (tests). */
  migrations?: Migration[]
  log?: (message: string) => void
  now?: () => Date
}

export interface AppDatabase {
  sqlite: DatabaseSync
  /** Typed query builder; reads go through it, writes use `transaction`. */
  orm: AppOrm
  schemaVersion: number
  /** Copy of the database made before an upgrade, if one was needed. */
  backupPath: string | null
  /** Runs Drizzle-built statements synchronously in one transaction (all or nothing). */
  transaction(queries: readonly SqlQuery[]): void
  close(): void
}

/** Anything with Drizzle's `toSQL()` (insert, update, delete builders). */
export interface SqlQuery {
  toSQL(): { sql: string; params: unknown[] }
}

function userVersion(sqlite: DatabaseSync): number {
  const row = sqlite.prepare('PRAGMA user_version').get() as { user_version: number } | undefined
  return row?.user_version ?? 0
}

function timestamp(date: Date): string {
  return date.toISOString().replace(/[:.]/gu, '-')
}

/**
 * Opens (and if needed creates or upgrades) the application database.
 *
 * Upgrades are safe: a copy is written to the backups folder first, every migration runs in its
 * own transaction together with the version bump, and a failure leaves the previous data in
 * place. A database written by a newer app version is never modified.
 */
export async function openDatabase(file: string, options: OpenDatabaseOptions): Promise<AppDatabase> {
  const migrations = options.migrations ?? MIGRATIONS
  const log = options.log ?? (() => {})
  const existed = existsSync(file) && statSync(file).size > 0
  let sqlite: DatabaseSync
  try {
    sqlite = new DatabaseSync(file, { enableForeignKeyConstraints: true })
    sqlite.exec('PRAGMA synchronous = FULL')
    sqlite.exec('PRAGMA busy_timeout = 3000')
  } catch (error) {
    throw new DatabaseError('open-failed', 'The settings database could not be opened.', { cause: error })
  }

  try {
    const current = userVersion(sqlite)
    if (current > migrations.length) {
      throw new DatabaseError(
        'newer-schema',
        `The data folder was used by a newer version of ZE Browser (database version ${current}). Use that version or newer.`,
      )
    }

    let backupPath: string | null = null
    if (current < migrations.length && existed && current > 0) {
      mkdirSync(options.backupsDir, { recursive: true })
      backupPath = join(options.backupsDir, `application-v${current}-${timestamp(options.now?.() ?? new Date())}.db`)
      try {
        await backup(sqlite, backupPath)
      } catch (error) {
        throw new DatabaseError('backup-failed', 'Could not back up the settings database before upgrading it.', { cause: error })
      }
      log(`database backup before upgrade: ${backupPath}`)
    }

    for (let index = current; index < migrations.length; index += 1) {
      const migration = migrations[index]
      applyMigration(sqlite, migration, index + 1)
      log(`database migration applied: ${migration.tag}`)
    }

    // node:sqlite is synchronous; Drizzle's proxy driver expects promises.
    const query = (sql: string, params: unknown[], method: 'run' | 'all' | 'values' | 'get') => {
      const statement = sqlite.prepare(sql)
      const values = params as SQLInputValue[]
      if (method === 'run') {
        statement.run(...values)
        return { rows: [] }
      }
      statement.setReturnArrays(true)
      // Drizzle expects `undefined` (not an empty array) when no row matches.
      if (method === 'get') return { rows: statement.get(...values) as unknown as unknown[] }
      return { rows: statement.all(...values) as unknown as unknown[][] }
    }
    const orm = drizzle(
      (sql, params, method) => {
        try {
          return Promise.resolve(query(sql, params, method))
        } catch (error) {
          return Promise.reject(error instanceof Error ? error : new Error(String(error)))
        }
      },
      { schema },
    )

    return {
      sqlite,
      orm,
      schemaVersion: migrations.length,
      backupPath,
      transaction: (queries) => runTransaction(sqlite, queries),
      close: () => {
        if (sqlite.isOpen) sqlite.close()
      },
    }
  } catch (error) {
    sqlite.close()
    throw error
  }
}

function applyMigration(sqlite: DatabaseSync, migration: Migration, version: number): void {
  // Foreign keys are switched off during schema changes (SQLite's documented procedure for
  // rebuilding tables) and verified before committing.
  sqlite.exec('PRAGMA foreign_keys = OFF')
  sqlite.exec('BEGIN IMMEDIATE')
  try {
    for (const statement of migration.statements) sqlite.exec(statement)
    const violations = sqlite.prepare('PRAGMA foreign_key_check').all()
    if (violations.length > 0) throw new Error(`${violations.length} foreign key violations`)
    sqlite.exec(`PRAGMA user_version = ${version}`)
    sqlite.exec('COMMIT')
  } catch (error) {
    if (sqlite.isTransaction) sqlite.exec('ROLLBACK')
    throw new DatabaseError('migration-failed', `Upgrading the settings database failed (${migration.tag}). Your data was not changed.`, {
      cause: error,
    })
  } finally {
    sqlite.exec('PRAGMA foreign_keys = ON')
  }
}

function runTransaction(sqlite: DatabaseSync, queries: readonly SqlQuery[]): void {
  sqlite.exec('BEGIN IMMEDIATE')
  try {
    for (const query of queries) {
      const { sql, params } = query.toSQL()
      sqlite.prepare(sql).run(...(params as SQLInputValue[]))
    }
    sqlite.exec('COMMIT')
  } catch (error) {
    if (sqlite.isTransaction) sqlite.exec('ROLLBACK')
    throw error
  }
}
