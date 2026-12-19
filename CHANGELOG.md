# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/);
versions follow the milestones in the GitHub Project. Nothing has been released yet.

## [Unreleased]

### Added
- Windows desktop app (v0.2 development version). Every account is an isolated, persistent
  browser session; one click in the sidebar switches account, instantly when the account is awake.
- Accounts for any website with name, home page, group, colour, picture or initials and website
  icon; groups that can be renamed, collapsed, reordered and deleted; *Find account* (Ctrl+K).
  Deleting an account also removes its login data.
- Tabs per account, restored after a restart; reopen closed tabs; back, forward, reload, home and
  address bar; plain-language error pages and a *Reload page* screen after a crash.
- Links that open new windows become tabs of the same account; sign-in popups open in the same account.
- Downloads with progress, file uploads, find in page, zoom, full screen, context menus, and
  keyboard shortcuts that also work while a web page has focus.
- Only the start-up account loads at launch. Sleeping accounts: automatically after 15 minutes
  without use (configurable), *Sleep now*, *Never sleep*; never automatically while audio, camera
  or microphone, a download or a popup is active.
- Unread counts from page titles (number or dot), *Mark as read*, a "playing audio" indicator.
- Desktop notifications from websites only with their permission, the app-wide switch on and the
  account set to *Badge and pop-ups* (*Badge only* and *Off* also stop websites that were allowed).
- Account-labelled native notifications with click routing, including waking sleeping accounts;
  optional Windows shortcut setup and a restricted notification-only remote preload.
- Confirmed Chromium's existing per-account website zoom persistence, with regression coverage
  for navigation, sleeping, restart, reset and Ctrl+wheel; no extra database store.
- Manual stable-release checks and verified download/restart updates. Personal data is preserved,
  program-file replacement is journalled and recoverable, and previous files are retained.
- Release manifests, SHA-256 checksums and an owner-gated release verification/publication guide.
- Global ad and tracker blocker with a blocked count and weekly filter-list updates.
- Website permission questions per account and website, remembered on request and manageable in
  Settings › Website permissions.
- Export and import of the configuration with validation, preview, confirmation and an automatic
  safety copy — never logins, cookies or passwords.
- Settings: general, appearance (dark and light theme, sidebar width), accounts, groups,
  performance, privacy and adblocking, website permissions, notifications, keyboard shortcuts,
  backup and restore, about (version and data folder).
- Portable build: `Build-Portable.bat`; portable folder and ZIP with `Start.bat` and `Update.bat`
  (keeps your data and the previous version, rolls back on failure); one running instance per data folder.
  Builds use `release\verified\` and stop on used targets, never deleting unrelated `release\`
  or `dist\` directories. Windows ZIP entries use portable forward-slash paths.
- Settings database with automatic, safe upgrades: a copy is saved before upgrading, and data
  written by a newer version is never changed.
- Automatic, verified copies of the settings (newest five). If the settings file is damaged or
  missing, ZE Browser offers to restore the newest copy that loads completely instead of starting
  empty; the damaged file is kept and logins are not affected.
- Window size and position are restored exactly, also at fractional display scaling.
- Documentation: security policy, architecture decision records, persistence, testing,
  troubleshooting, reference products and discovered edge cases.
- Product documentation (PRODUCT, REQUIREMENTS, ARCHITECTURE, AGENTS), issue templates, OpenSpec setup.
- GitHub Project with backlog, milestones and views; automated checks on Windows (GitHub Actions).

### Changed
- Account/tab selection now follows authoritative main-process state; older throttled pushes no
  longer bounce selection and unexpectedly close the find bar.
- Portable update hashing and process checks use built-in .NET APIs, avoiding missing Windows
  PowerShell modules on some machines and hosted CI runners.
- Updates recognize Windows short directory names without allowing linked launches, and the
  updater correctly identifies the running application before replacing its files.
- Program replacement and rollback wait briefly for Windows to release busy files; persistent
  locks produce an explicit failure without resetting personal data.
- The approved v0.1 prototype interface is now the desktop app's interface. With sample data it
  remains available in a normal browser ("mock mode", `npm run dev:ui`) for UI review.
- The configuration is stored in a SQLite database (`data\application.db`) instead of the
  previously planned JSON file.
- README and ARCHITECTURE rewritten for the desktop app.

### Security
- Every web page and popup runs sandboxed and isolated, without Node.js and without access to the app.
- The app's interface runs on a private origin under a strict content security policy; the main
  process accepts only validated commands from it.
- Website permissions are denied unless you allow them; device access and screen sharing are refused.
- Links to other applications need confirmation; protocols known to be abused (such as `ms-msdt:`)
  are always refused; web pages cannot open local files.
- Hardened Electron build (fuses), cookies encrypted with the Windows user's key, developer tools
  disabled in packaged builds; logs record website origins only.
- No telemetry, no cloud, no app account. A test records all network connections of a session
  and fails if the app itself contacts any server (spell checking downloads nothing).

### Notes
- Owner acceptance of the v0.1 prototype ([#1](https://github.com/ppaz0cush/ZEBrowser/issues/1))
  and of the v0.2 scope ([#2](https://github.com/ppaz0cush/ZEBrowser/issues/2)) is pending.
  Known gaps are listed in [README.md](README.md#known-limitations).
