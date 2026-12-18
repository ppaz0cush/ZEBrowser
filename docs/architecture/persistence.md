# Persistence: database, migrations and backup format

How ZE Browser stores its data, how the database schema evolves, and how configuration backups
stay importable by later versions. Decision record: [0004](../decisions/0004-sqlite-with-node-sqlite-and-drizzle.md);
data folder: [0005](../decisions/0005-portable-data-layout.md).

## What is stored where

Paths are relative to the data folder (`<ZE Browser folder>\data` in the portable app).

| Location | Contents | Written by |
|---|---|---|
| `application.db` | Groups, accounts, open tabs, settings, remembered permission answers, pending deletions, window position | `src/infrastructure/persistence/` |
| `browser\Partitions\<account id>\` | One account's cookies, storage and cache | Chromium (one session per account) |
| `backups\application-v<old version>-<timestamp>.db` | Copy of the database made before an upgrade | `openDatabase` |
| `backups\automatic\application-<timestamp>.db` | Verified copies of the database, newest five: made 60 seconds after a configuration change, when the app closes with a change not yet copied, and once for existing data | `AutomaticCopies` |
| `backups\damaged\<timestamp>\` | A damaged (or replaced) database and its journal files, set aside during recovery | `recovery.ts` |
| `backups\before-import-<timestamp>.json` | The configuration as it was before an import replaced it (backup format) | `BackupService` |
| `adblock\engine-v<n>.bin` | Serialised ad-block filter engine | `AdblockService` |
| `logs\main.log` | Log file (website origins only) | electron-log |

`application.db` never contains cookies, passwords or website data.

## Database schema

Schema version **1** (migration `0000_initial`). Source of truth:
[`src/infrastructure/persistence/schema.ts`](../../src/infrastructure/persistence/schema.ts).
Booleans are stored as `0`/`1`; times as milliseconds since 1970.

```mermaid
erDiagram
  groups ||--o{ accounts : "contains (delete restricted)"
  accounts ||--o{ tabs : "open tabs (cascade)"
  accounts ||--o{ site_permissions : "remembered answers (cascade)"
```

| Table | Purpose | Columns | Notes |
|---|---|---|---|
| `meta` | Small facts about the database and this computer | `key` (PK), `value` | Keys: `initialized` (`1` once a workspace was created or imported), `lastAccountId`, `windowState` (JSON: bounds, maximised). Not exported. |
| `groups` | Account groups | `id` (PK), `position`, `name`, `collapsed` | Display order = `position` |
| `accounts` | Accounts | `id` (PK), `group_id` → `groups`, `position`, `name`, `home_url`, `site_id`, `color`, `avatar` (JSON), `icon` (nullable), `never_sleep`, `notifications` (`all`, `badge-only`, `off`) | The id is also the name of the account's session folder |
| `tabs` | Open tabs per account, restored without loading at the next start | `id` (PK), `account_id` → `accounts`, `position`, `url`, `title`, `active` | Tabs showing an invalid address are not saved |
| `settings` | Application settings | `key` (PK), `value` (JSON) | One row per setting ([below](#settings-keys-and-evolution)) |
| `site_permissions` | Remembered answers to permission requests | `account_id` → `accounts`, `origin`, `permission`, `allow`, `decided_at`; PK = (`account_id`, `origin`, `permission`) | |
| `pending_profile_deletions` | Login-data folders of deleted accounts still to be removed from disk | `account_id` (PK), `requested_at` | No foreign key: the account row is already gone |

## Writing and reading

- **Workspace saves:** after a change, `WorkspaceService` marks the workspace dirty; about 400 ms
  later, and at shutdown, `SqliteWorkspaceRepository.save` writes groups, accounts, tabs, settings,
  `initialized` and `lastAccountId` in **one transaction**. Rows are updated in place and only
  groups and accounts that no longer exist are deleted, so remembered permissions survive; tabs
  are rewritten.
- **Write-through stores** (`stores.ts`): permission answers (the workspace is saved first so the
  account row exists), pending deletions, and the window position (on close).
- **Tolerant reading** (`loadWorkspace`): unknown colours become `blue`, invalid avatar data becomes
  initials, unknown icons are dropped, unknown notification modes become `all`, and settings pass
  through `normalizeSettings`. Values written by other versions never break loading.
- The connection uses `PRAGMA synchronous = FULL`, foreign keys on and a 3-second busy timeout.

## Opening and upgrading

`openDatabase` in [`database.ts`](../../src/infrastructure/persistence/database.ts):

1. Open (or create) `application.db` and read `PRAGMA user_version`.
2. If the version is **higher** than the number of migrations bundled in the app → stop. A
   database written by a newer version is never modified.
3. If migrations are pending and the database already existed with version ≥ 1 → write a copy to
   `backups\application-v<version>-<timestamp>.db` (SQLite online backup). If that fails → stop.
4. For each pending migration: foreign keys off → `BEGIN IMMEDIATE` → statements →
   `PRAGMA foreign_key_check` → `PRAGMA user_version = n` → `COMMIT` (or `ROLLBACK` on any error)
   → foreign keys on.

Migrations are bundled into the main process at build time (`migrations.ts`, `import.meta.glob`)
and applied in file-name order. The schema version equals the number of migration files.

### Failure behaviour

In every case below the app shows an error dialog (with the data folder path), writes details to
`logs\main.log` and exits; it never "repairs" data by resetting it.

| Situation | What happens to the data | Message |
|---|---|---|
| Database written by a newer version | Nothing is modified | "The data folder was used by a newer version of ZE Browser (database version N). Use that version or newer." |
| The pre-upgrade copy cannot be written | No migration runs | "Could not back up the settings database before upgrading it." |
| A migration fails | That migration is rolled back; the database stays at the last fully applied version; the pre-upgrade copy is in `backups\` | "Upgrading the settings database failed (<migration>). Your data was not changed." |
| The file cannot be opened (locked, no permission, disk error) | Nothing is modified | "The settings database could not be opened." |

### Damaged or missing database ([#56])

Damage is recognised only from SQLite itself: `SQLITE_CORRUPT`/`SQLITE_NOTADB` while opening, or a
failed `PRAGMA quick_check` (run at every start; milliseconds for this small file). Locks, I/O and
permission errors, a newer schema and loader bugs never lead to replacing the file.

1. Candidates are the automatic copies and the copies made before upgrades, newest first. Each is
   copied to `application.db.restoring`, opened with the normal migrations and fully loaded; the
   first one that works is offered. Its list of login data still to be removed is cleared, so an
   older copy can never trigger the removal of login data that is in use again.
2. A native dialog explains the problem and shows the copy's date and its number of accounts and
   groups: **Restore this copy** (default), **Start with empty settings**, or **Quit**. Without a usable
   copy: **Start with empty settings**, **Open data folder**, or **Quit** (default).
3. Restoring first copies the damaged file and any journal files to `backups\damaged\<time>\`,
   deletes the journals (a stale journal must not be applied to the restored file) and renames the
   staged copy over `application.db` — the database file is never absent. If the rename fails (for
   example a file lock), the damaged file stays in place and the question returns at the next start.
4. A missing or empty `application.db` with usable copies is treated the same way (it may have been
   deleted by accident); without copies, a new empty database is created as on first start.

Website logins are not part of the database; restored accounts keep their sessions because their
ids are unchanged. Accounts created after the copy are missing; their login folders stay on disk
(importing a configuration backup that contains them reconnects them). Automated tests use
`ZE_TEST_RECOVERY=restore|fresh|quit` (with `ZE_TEST=1`) instead of the native dialog.

While the app runs, a failed save is rolled back and the user sees "Your latest changes could not
be saved. Details are in the log file."

## Changing the schema

1. Edit `src/infrastructure/persistence/schema.ts`.
2. Generate the migration: `npm run db:generate -- --name <change>`. drizzle-kit writes
   `migrations/NNNN_<change>.sql` and updates `migrations/meta/`. Data changes drizzle-kit cannot
   infer go into the same file, separated by `--> statement-breakpoint`, or into an empty migration
   created with `npm run db:generate -- --custom --name <change>`.
3. Review the SQL. A migration runs inside one transaction with foreign keys switched off and
   checked before commit: do not add `BEGIN`/`COMMIT`, `VACUUM` or other statements that cannot run
   in a transaction. `PRAGMA foreign_keys` lines that drizzle-kit may emit around table rebuilds
   have no effect inside the transaction; the runner handles foreign keys.
4. Adapt `workspace-repository.ts` / `stores.ts`; keep reading tolerant of old values.
5. Extend `tests/integration/database.test.ts`: upgrade from the previous schema with data, and the
   behaviour you changed.
6. When the schema is **released**, add `tests/fixtures/database/schema-vN.sql` — synthetic data in
   exactly that schema, ending with `PRAGMA user_version = N` — and a test that opens it with the
   current app (like the existing `schema-v1.sql` test).
7. Update the schema table above.

Rules:

- **Never edit, rename, reorder or delete a released migration.** Fix mistakes with a new migration.
- Never edit a historical fixture; add a new one per released schema.
- Every migration must work on any database of the previous version, including empty ones.

## Settings keys and evolution

| Key | Type | Default | Allowed values |
|---|---|---|---|
| `adblock` | boolean | `true` | |
| `sleepAfterMinutes` | integer | `15` | 0–1440; `0` = never |
| `notifications` | boolean | `true` | |
| `badgeStyle` | text | `count` | `count`, `dot` |
| `startup` | text | `last-account` | `last-account`, `first-account` |
| `theme` | text | `dark` | `dark`, `light` |
| `sidebarWidth` | integer | `248` | 64–420 (clamped) |

`normalizeSettings` ([`src/core/domain/settings.ts`](../../src/core/domain/settings.ts)) builds valid
settings from stored **and** imported values: unknown keys are ignored, missing or invalid values
fall back to the default. Therefore:

- **Adding a setting needs no migration:** add it to `AppSettings` and `DEFAULT_SETTINGS`
  (`src/core/domain/types.ts`), to `normalizeSettings`, to the `settings:update` schema in
  `src/core/ipc/contract.ts`, and to the UI. Add a unit test that data without the key loads with
  the default.
- **Never change the type or meaning of an existing key;** add a new key instead (optionally reading
  the old key as a fallback in `normalizeSettings`).
- **Removing a setting:** stop reading it; old rows are ignored (a migration may delete them).

## Backup format (`ze-browser-config`)

Created by Settings › Backup and restore › Export… and by the safety copy before an import.
Contains groups, accounts (including avatar pictures as `data:` URLs) and settings — never login
sessions, cookies, passwords, history, open tabs, permission answers or window position.

```json
{
  "format": "ze-browser-config",
  "version": 1,
  "exportedAt": "2026-12-18T10:00:00.000Z",
  "config": {
    "groups": [{ "id": "g-social", "name": "Social", "collapsed": false }],
    "accounts": [
      {
        "id": "acc-personal",
        "groupId": "g-social",
        "siteId": "facebook",
        "name": "Personal",
        "homeUrl": "https://facebook.com/",
        "color": "blue",
        "avatar": { "kind": "initials", "text": "P" },
        "neverSleep": false,
        "notifications": "all"
      }
    ],
    "settings": { "adblock": true, "sleepAfterMinutes": 30, "theme": "dark" }
  }
}
```

**Import** (`parseBackup` in [`src/core/domain/backup.ts`](../../src/core/domain/backup.ts), then
`BackupService`):

- Refused (errors): files over 20 MB, invalid JSON, another format, a missing or newer `version`,
  more than 200 groups or 1000 accounts, ids that do not match `^[a-z0-9][a-z0-9-]{0,63}$` (ids
  become folder names), names over 120 characters, invalid home pages, accounts whose group is
  missing, duplicates.
- Accepted with warnings: unknown colour (→ `blue`), unknown icon (→ default), unsupported picture
  (→ initials; only PNG, JPEG, WebP or GIF up to 512 KB), no settings at all (→ defaults; single
  missing settings get their default silently); fields such as `sessions`, `cookies` or `passwords`
  are ignored. `siteId` is recomputed from the home page.
- Then: preview (counts, warnings, accounts kept signed in, accounts that will be removed with
  their logins) → confirmation → safety copy in `backups\` → replacement in one transaction.
  Accounts with the same id keep their login; accounts missing from the file are removed together
  with their login data. A previewed import expires after 10 minutes.

**Evolution rules**

- Increase `BACKUP_VERSION` only for **breaking** changes (a field renamed, removed, made required,
  or its meaning changed). New optional fields keep the version: older versions ignore unknown
  fields, newer versions use defaults for missing ones.
- `parseBackup` must keep reading **every older released format** (REQUIREMENTS 21) by converting
  it in code. Files of a newer format are refused with a clear message, never imported partially.
- Add a synthetic fixture per released format, `tests/fixtures/backups/backup-format-vN.json`, with
  an integration test that imports it (like `backup-format-v1.json`). Never edit existing fixtures.
- Exports must never contain login data (REQUIREMENTS 19); an end-to-end test checks that an
  exported file does not contain the signed-in test user.

[#56]: https://github.com/ppaz0cush/ZEBrowser/issues/56
