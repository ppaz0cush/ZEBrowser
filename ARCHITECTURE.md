# Architecture

Distinguishes **approved** decisions from **proposals** that still need investigation. Change an
approved decision only with a demonstrated need and owner approval.

## Approved

| Area | Decision |
|---|---|
| Platform | Electron desktop app for Windows (Chromium web engine) |
| UI | React + TypeScript + Vite + Tailwind CSS + shadcn/ui (Radix) + lucide icons, validated in the v0.1 prototype |
| State | Small Zustand stores; configuration separate from runtime session state |
| Boundaries | Renderer (UI) depends only on typed service contracts (`BrowserEngine`, `ConfigStore`, `FileService`); Electron access only through a preload bridge with context isolation; no Node.js in web pages |
| Sessions | One persistent Electron session partition per account (`persist:account-<id>`); deleted with the account |
| Web content | One `WebContentsView` per tab, positioned over the content area by the main process |
| Ad blocking | `@ghostery/adblocker-electron`, enabled on every account session from one global setting |
| Configuration | Versioned JSON in the portable data folder; migrations on start-up with a backup of the previous file |
| Backup format | `ze-browser-config` JSON with a format version; never contains session data |
| Updates | Manual "Check for updates" against GitHub Releases; no own backend |
| Specifications | OpenSpec (`openspec/`) for detailed change specifications |
| Tests | Unit tests for domain logic, Playwright end-to-end tests with local test pages |

## Proposals (need investigation)

| Topic | Options |
|---|---|
| Packaging | electron-builder "portable"/zip target vs. Electron Forge zip |
| Portable data location | Folder next to the executable vs. user-chosen location; behaviour when the folder is read-only |
| Unread counts | Page title parsing vs. favicon badges vs. per-site rules |
| Sleeping | Destroying views vs. `webContents` discard; protection of calls/downloads |
| Update mechanism | Download zip + swap folder via a small updater step |
| Window frame | Frameless with `titleBarOverlay` vs. native frame |

## Module map

| Module | Responsibility |
|---|---|
| Accounts | Accounts, groups, ordering, identity (avatar, colour, icon) |
| Sidebar & UI | Window layout, sidebar, themes, empty/error states |
| Navigation & Tabs | Tabs, history, address bar, links, context menus, find, zoom |
| Web Platform | Popups/OAuth, downloads, uploads, permissions, notifications, audio, fullscreen |
| Performance | Lazy loading, sleeping, crash recovery, benchmarks |
| Privacy & Adblock | Session isolation, security baseline, ad blocking |
| Settings | Settings window |
| Backup & Compatibility | Config format, migrations, export/import |
| Distribution | Build, portable package, single instance, shutdown, updates |
| Engineering / Documentation | Tooling, tests, CI, docs |
