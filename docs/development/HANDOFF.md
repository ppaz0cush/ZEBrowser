# Development handoff

Concise state for the next agent or developer. Update at every meaningful checkpoint.
Last update: 2026-12-19, continuation of #37, #32, #61 and #62.

## Where things are

- Branch: `develop` (pushed; a draft pull request to `main` exists — never merge without the owner).
  `main` holds only the project-initialization documents.
- Run everything with **Windows Node.js 24+** (from WSL: `scripts/win-npm.sh run <script>`).
- `npm run verify` = formatting, lint + architecture boundaries, type check, unit, integration,
  end-to-end (desktop app, incl. security) and UI tests. `npm run verify:release` adds the portable
  package and its smoke test. CI runs the same on `windows-latest` for every push.
- Product state per issue: GitHub Project "ZE Browser" (#2). Specs of current behaviour:
  `openspec/specs/` (9 capabilities, 45 requirements); three verified continuation changes are
  archived under `openspec/changes/archive/2026-12-19-*`.

## Current phase

Continuation implementation and full release verification are complete on `develop`; draft PR #69
tracks the work. No new owner feedback was found on waiting items. Do not mark acceptance,
merge `main`, tag or publish without the owner.

- #37: account-labelled main-process notifications, click routing/wake, optional Windows shortcut
  setup, restricted main-frame preload; unsupported frames/workers denied.
- #32: Chromium already remembers zoom within each account. Verified with native tests; no
  competing database store or migration added.
- #61: manual stable-release check, validated manifests/downloads, independent Windows worker,
  readiness handoff, data-preserving replacement/recovery and automatic restart.
- #62: release manifest/SHA256SUMS, guards and owner-gated release procedure.
- Builds now generate `release/verified/`; existing used `release/ZE Browser/data` was not touched.
- Direct native portable tests keep production fuses unchanged and use temporary renderer-only CDP.
  Windows detached PowerShell can exit without executing; use the tested independent worker.
  Literal `ProcessStartInfo` avoids bracket-path restart failures.

v0.2 (core multi-account browser) implemented, plus most of v0.3–v0.5. Everything implemented is
covered by automated tests and waits for owner acceptance (status *Waiting for Owner*, or
*Verification* for engineering items). Nothing is released.

## Verified (automated tests)

Isolated persistent sessions per account · one-click switching without reload · lazy loading ·
tabs (open/close/reopen/restore), navigation, address bar · links, Ctrl+click and sign-in popups in
the same session · sleeping (manual, automatic, never-sleep, protected activity) · edit, group,
move, reorder and delete accounts (login data removed) · downloads, uploads, find, zoom, full
screen, shortcuts inside pages · crash recovery · permissions remembered per account+website ·
notification pop-ups follow the settings · external links with confirmation · audio indicator ·
global adblock · export/import · SQLite with migrations, pre-upgrade copy, automatic copies and
recovery from a damaged database · window size/position · portable build, update script, single
instance, graceful shutdown · security baseline · no network traffic of the app's own.

## Test results at this checkpoint

`npm run verify:release` passed: **30 unit, 23 integration, 39 E2E (31 browser + 8 security),
14 mock-mode UI**, early data/PowerShell guards, lint/boundaries, types, artifact checks and
unmodified portable smoke test. Native portable updates preserve both synthetic logins through
automatic restart. No tests failed or were skipped. `npm run release:verify` independently passed.
Hosted CI exposed missing Windows PowerShell modules and a Windows short-name mismatch between
the executable and canonical data folder. Hashing/ancestry use .NET APIs; executable identity and
updater process matching now recognize 8.3 aliases without accepting linked launches. Native tests
reproduced both the disabled button and missed live-process preflight before the fixes. The full
local release checks were repeated successfully; confirm the latest hosted CI run after pushing.
Native file-lock tests also reproduce transient rename denial and verify bounded retries plus
explicit persistent-lock failure, original-program preservation and journal/stage cleanup.

## Known gaps / next steps

1. Process owner acceptance/feedback on #37, #32, #61 and #62 and the draft PR. Never merge or
   publish without approval. Confirm the latest Windows CI run with `gh run list`.
2. Clear one account's data (#50); first release user guide (#63).
3. No stable release is published yet. #62 prepares release tooling; publication remains owner-gated.
4. Pages are hidden (blank) under menus and dialogs (#65); mock code in the desktop bundle (#66).
5. npm audit advisories in build tools only (#68).
6. Screen sharing refused (#67, idea).

## Environment notes

- Windows `tar.exe` cannot handle non-ASCII paths; the smoke test extracts to an ASCII folder and renames.
- Playwright keyboard events bypass `before-input-event`: use `ze.pressInPage` (waits for focus).
- Native dialogs: replace `dialog.*` via `ze.app.evaluate`; settings recovery uses `ZE_TEST_RECOVERY`.
- Hosted runners can pass a PowerShell 7 module path to Windows PowerShell 5.1. Portable update
  hashing and WMI queries must not depend on `Get-FileHash` or `Get-CimInstance` being available.
- Windows may launch through an 8.3 directory alias while the data folder has its long name.
  Keep alias-aware identity and process matching, the live-app preflight regression, and rejection
  of junction/symlink launches; do not replace these with text-only or unrestricted realpath checks.
- OpenSpec from WSL: `OPENSPEC_TELEMETRY=0 npx -y @fission-ai/openspec@2.4.1 <command>`.

## Decisions waiting for the owner

Acceptance of the prototype (#1) and of the v0.2 scope/implementation (#2), licence (#3), Google
sign-in and the user agent (#64). Autonomous assumptions are listed in PRODUCT.md.
