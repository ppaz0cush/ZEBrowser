# Development handoff

Concise state for the next agent or developer. Update at every meaningful checkpoint.
Last update: 2026-12-19, end of the overnight autonomous build.

## Where things are

- Branch: `develop` (pushed; a draft pull request to `main` exists — never merge without the owner).
  `main` holds only the project-initialization documents.
- Run everything with **Windows Node.js 24+** (from WSL: `scripts/win-npm.sh run <script>`).
- `npm run verify` = formatting, lint + architecture boundaries, type check, unit, integration,
  end-to-end (desktop app, incl. security) and UI tests. `npm run verify:release` adds the portable
  package and its smoke test. CI runs the same on `windows-latest` for every push.
- Product state per issue: GitHub Project "ZE Browser" (#2). Specs of current behaviour:
  `openspec/specs/` (9 capabilities, 37 requirements).

## Current phase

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

Unit 25 · integration 15 · end-to-end 19 + security 7 (real Electron app) · UI (mock mode, Edge) 14
· portable smoke test · benchmark (30 accounts; `docs/benchmarks/`). All passing.

## Known gaps / next steps

1. Clicking a desktop notification does not switch account; toasts of the unregistered portable
   app may not appear (#37).
2. Zoom not remembered after restart (#32); clear one account's data (#50).
3. In-app "Check for updates" (#61); release process (#62); user guide (#63).
4. Pages are hidden (blank) under menus and dialogs (#65); mock code in the desktop bundle (#66).
5. npm audit advisories in build tools only (#68).
6. Screen sharing refused (#67, idea).

## Environment notes

- Windows `tar.exe` cannot handle non-ASCII paths; the smoke test extracts to an ASCII folder and renames.
- Playwright keyboard events bypass `before-input-event`: use `ze.pressInPage` (waits for focus).
- Native dialogs: replace `dialog.*` via `ze.app.evaluate`; settings recovery uses `ZE_TEST_RECOVERY`.
- OpenSpec from WSL: `OPENSPEC_TELEMETRY=0 npx -y @fission-ai/openspec@2.4.1 <command>`.

## Decisions waiting for the owner

Acceptance of the prototype (#1) and of the v0.2 scope/implementation (#2), licence (#3), Google
sign-in and the user agent (#64). Autonomous assumptions are listed in PRODUCT.md.
