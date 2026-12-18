# Development handoff

Concise state for the next agent or developer. Update at every meaningful checkpoint.
Last update: 2026-12-19 (overnight autonomous build).

## Where things are

- Branch: `develop` (never merged into `main` without owner review). Last stable commit: see `git log`.
- Run everything with **Windows Node.js** (from WSL: `scripts/win-npm.sh run <script>`).
- `npm run verify` = formatting, lint + architecture boundaries, type check, unit, integration,
  end-to-end tests of the real Electron app. Must pass before every commit.
- `npm run package -- --smoke-test` = portable folder `release/ZE Browser/` + ZIP, smoke-tested.

## Current phase

v0.2 core multi-account browser implemented and verified with automated tests; packaging done.
Remaining work: documentation/ADRs/OpenSpec, visual check of the real app, GitHub status
updates, performance benchmarks, and the open items below.

## Working (verified by automated tests)

Isolated persistent sessions per account · one-click switching without reload · lazy loading at
start · tabs per account (open/close/reopen/restore) · navigation and address bar · links and
sign-in popups in the same session · sleeping (manual, automatic after 15 min, never-sleep,
protected while audio/camera/downloads/popups) · delete account with login-data removal (next
start) · groups, ordering, edit (unit-tested service; UI from the approved prototype) · downloads
· uploads · find in page · zoom · shortcuts inside pages · crash recovery · permission prompts
remembered per account+website · external links with confirmation · global adblock (Ghostery
engine, network filters) · configuration export/import with preview and safety copy · SQLite
with migrations, pre-upgrade backup, failure safety · portable build, update script, single
instance, graceful shutdown · security baseline (sandbox, isolation, CSP, IPC validation).

## Known gaps / next steps

1. Desktop notifications rely on Electron defaults (toasts may not show for an unregistered
   portable app); clicking a notification does not switch account yet (#37).
2. HTML fullscreen video is implemented but not covered by an automated test (#39).
3. Zoom is not remembered across restarts (#32).
4. Renderer bundle still contains the mock-mode code (inactive in the desktop app).
5. Update from inside the app (#61) not implemented; Update.bat works from a ZIP.
6. Screen sharing is denied (no picker yet).

## Decisions waiting for the owner

See the final report and GitHub issues labelled `decision` (licence #3, prototype acceptance #1,
v0.2 scope #2) plus: Google sign-in in embedded browsers (default user agent kept).
