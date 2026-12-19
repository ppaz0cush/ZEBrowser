# Development handoff

Concise state for the next agent or developer. Update at every meaningful checkpoint.
Last update: 2026-12-19, v1.0.1 (updater fix) after the v1.0.0 completion under the owner's delegation.

## Where things are

- Branches: `main` (released source) and `develop` (work in progress; merged into `main` through
  pull requests with passing CI). Tags `vX.Y.Z` mark published releases.
- Run everything with **Windows Node.js 24+** (from WSL: `scripts/win-npm.sh run <script>`).
- `npm run verify` = formatting, lint + architecture boundaries, type check, unit, integration,
  end-to-end (desktop app, incl. security) and UI tests. `npm run verify:release` adds the portable
  package, licence/notices checks and real portable-update tests. CI runs the same on
  `windows-latest` for every push and pull request.
- Product state per issue: GitHub Project "ZE Browser" (#2). Specs of current behaviour:
  `openspec/specs/`; verified changes are archived under `openspec/changes/archive/`.
- Owner-facing information: the wiki page **ZE Browser** (see AGENTS.md § 14). Keep it in sync.

## Current phase

**v1.0.1 — Stable personal release (current).** On 2026-12-19 the owner merged draft PR #69 and delegated
completion: finish all backlog items, publish a release, close every issue, keep repository
Markdown for agents and the wiki page for the owner. Decisions taken under that delegation are in
PRODUCT.md (licence MIT, honest user agent, idea #46 included, #67 withdrawn for security). All milestones v0.1–v1.0 are
complete; the GitHub Project has no open items.

Added in the completion round: clear one account's website data (#50), still page picture under
menus/dialogs (#65), mock mode removed from the desktop bundle (#66), memory per account (#46),
pre-release security review and fixes (#51; the screen sharing picker #67 was withdrawn because
Electron 45 lets legacy desktop capture bypass it), build-tool advisories
reduced (#68), MIT licence and generated third-party notices (#3), long-term engineering principles
(AGENTS.md § 13) and the extension guide (docs/development/EXTENDING.md).

**v1.0.1** fixes the in-app update: GitHub serves release downloads through a 302 redirect to
`release-assets.githubusercontent.com`, and Electron's `net.fetch(…, { redirect: 'manual' })`
rejects redirects ("Redirect was cancelled"), so 1.0.0 could not check or download. Updates now
run in a filtered in-memory session (OpenSpec `fix-update-download-redirects`). The local release
server redirects like GitHub; `npm run release:check-live` proves each publication against the
real GitHub.

State after the delegation (2026-12-19): releases v1.0.1 (latest) and v1.0.0 (marked superseded) are
published; all 69 issues are closed (#67 as not planned, #74 = the updater fix) with project Status
Released/Cancelled; milestones v0.1–v1.0 are closed; the wiki page *ZE Browser* describes 1.0.1.

## How to continue

- New owner requests arrive as GitHub Issues (often only a title): triage them (AGENTS.md § 5).
- Next version: set `package.json` to `1.1.0-dev` on `develop` when the first change lands, add
  entries under `[Unreleased]` in CHANGELOG, and release with docs/releases/README.md (push a
  `vX.Y.Z` tag on `main`; the Release workflow builds, verifies and drafts the release).
- Keep `docs/security/dependencies.md` current when dependencies change; repeat a security review
  after larger changes to IPC, permissions, windows or updates.

## Environment notes

- Windows `tar.exe` cannot handle non-ASCII paths; the smoke test extracts to an ASCII folder and renames.
- Playwright keyboard events bypass `before-input-event`: use `ze.pressInPage` (waits for focus).
- Native dialogs: replace `dialog.*` via `ze.app.evaluate`; settings recovery uses `ZE_TEST_RECOVERY`.
- Hosted runners can pass a PowerShell 7 module path to Windows PowerShell 5.1. Portable update
  hashing and WMI queries must not depend on `Get-FileHash` or `Get-CimInstance` being available.
- Windows may launch through an 8.3 directory alias while the data folder has its long name.
  Keep alias-aware identity and process matching, the live-app preflight regression, and rejection
  of junction/symlink launches; do not replace these with text-only or unrestricted realpath checks.
- The packaged app refuses remote debugging unless `ZE_TEST=1`; the hardened portable tests set it.
- After publishing a release run `npm run release:check-live` (real GitHub; not part of `verify`).
- Intermittent, seen once (2026-12-19, local full run): right after the first account was added, its
  page had no viewport (`element is outside of the viewport`); 12 isolated repeats and the next full
  run passed. Failed E2E tests now write `windows.json` (window/view visibility and bounds) and
  `main.log` to their `test-results` folder (CI uploads it) — read them before changing layout code.
- Update tests derive the app version and a newer candidate from `package.json`
  (`tests/e2e/versions.ts`); no test hard-codes the current version.
- OpenSpec from WSL: `OPENSPEC_TELEMETRY=0 npx -y @fission-ai/openspec@2.4.1 <command>`.
- The GitHub wiki is `https://github.com/ppaz0cush/ZEBrowser.wiki.git` (branch `master`).
