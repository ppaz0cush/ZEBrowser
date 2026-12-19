# ZE Browser

A lightweight, portable Windows browser for people who keep **many accounts of the same
websites** — for example six Facebook and six VOZ accounts, plus Instagram and LinkedIn. Every
account has its own isolated login that survives restarts, and every account is **one click away**
in a permanent sidebar. Chrome or Edge stay your normal browsers; ZE Browser is for multi-account work.

> **Status: pre-release — v0.2 in development.** No release has been published yet; you can build
> the portable app yourself ([how](#get-ze-browser)). The licence is still to be decided ([#3]).

![ZE Browser: 15 sample accounts in three groups in the sidebar; the active account is highlighted and named in the toolbar](docs/screenshots/desktop-main-1920x1080.png)

*Screenshots show synthetic accounts and a local test page, never real websites or accounts.*

## Who it is for

- You switch between 10–40 website accounts every day, several of them on the same website.
- Browser profiles feel heavy for this: separate windows, profile pickers, extra clicks.
- You want to see at a glance which account is active — and never post from the wrong one.

## Features

### Available in this development version

**Accounts**
- Add any website as an account: name, home page, group, colour, picture or initials, website icon.
- Every account has its own isolated, persistent session (cookies, storage, cache). Nothing is
  shared between accounts; logins survive restarts.
- **One click** in the sidebar switches account. Awake accounts switch instantly, without reloading.
- The active account is highlighted in the sidebar and named in the toolbar. Accounts of the same
  website are told apart by name, colour, avatar initials (kept unique within a group) and a website badge.
- Groups: create, rename, collapse, reorder, delete (moving or deleting their accounts). Accounts
  can be reordered and moved between groups. *Find account* with Ctrl+K.
- Deleting an account asks first and removes its login data from the computer.

**Browsing**
- Tabs per account; reopen closed tabs (Ctrl+Shift+T); open tabs come back after a restart.
- Back, forward, reload, home and an address bar; clear messages when a page cannot load or crashes.
- Links that open new windows become tabs of the same account; "Sign in with …" popups open as
  popup windows in the same account.
- Downloads (to your Windows Downloads folder, with progress), uploads, find in page, remembered
  zoom per website within each account, full
  screen, context menus with *Open link in new tab* and *Open link in default browser*.
- Keyboard shortcuts that also work while a web page has focus (Settings › Keyboard shortcuts).

**Staying light**
- Only the start-up account loads at launch; the others load when you open them.
- Background accounts **sleep** after 15 minutes without use (configurable, or never), or when you
  choose *Sleep now*. They stay signed in and wake with one click. Accounts can be set to *Never
  sleep*; automatic sleeping skips accounts that play audio, use the camera or microphone, download
  a file or have a popup open.

**Notifications**
- Unread counts from page titles such as "(3) Facebook", shown as a number or a dot; *Mark as read*.
- Desktop notifications from websites only with your permission, and only while Settings ›
  Notifications allows them: an app-wide switch, and per account *Badge and pop-ups*, *Badge only*
  or *Off*.
- A read-only "playing audio" indicator.
- Notifications are labelled with the account; clicking one shows that account and its tab,
  waking it if needed. Settings > Notifications provides optional Windows setup (an app-owned
  Start Menu shortcut, no installer or administrator rights).

**Privacy and safety**
- One global ad and tracker blocker for all accounts — the shield in the toolbar switches it and
  shows how many requests were blocked; filter lists update weekly.
- Websites must ask before showing notifications, using the camera, microphone or location, or
  reading the clipboard; answers can be remembered per account and website and revoked in Settings.
- Links to other applications (`mailto:`, `tel:`, app links) open only after you confirm; known
  dangerous ones are always refused.
- No telemetry, no account, no cloud — see [Privacy](#privacy).

**Your data**
- Portable: no installation; all personal data in a `data` folder next to the program.
- Export and import of your configuration (groups, accounts, settings, pictures) with a preview and
  an automatic safety copy — never logins, cookies, passwords or history.
- Safe automatic upgrades of the settings database (a copy is kept before every upgrade).
- Automatic, verified copies of your settings. If the settings file is ever damaged, ZE Browser
  offers to restore the newest good copy instead of starting empty; logins are not affected.
- Dark (default) and light theme; resizable sidebar that turns into an avatar rail; remembered
  window size and position.
- Settings > About > **Check for updates** checks stable GitHub Releases only on demand.
  **Download and restart** verifies the release and replaces only program files, keeping your data.
  No stable release has been published yet.

### Planned

| Feature | Issue |
|---|---|
| Clear the browsing data of one account | [#50] |
| Screen sharing with a window/screen picker (idea) | [#67] |
| First published release (the [release procedure](docs/releases/README.md) is ready; owner approval required) | [#62] |

Everything else is in the [GitHub Project](https://github.com/users/ppaz0cush/projects/2).

**Not planned, by design:** sync or cloud services, app accounts, telemetry, a password manager,
an extension store, split view, translation, workspaces that hide accounts, per-account or
per-site ad-block rules, mute or volume controls.

## Screenshots

| Light theme | Narrow sidebar (avatars only) |
|---|---|
| ![Light theme](docs/screenshots/desktop-main-light.png) | ![Narrow sidebar showing only avatars](docs/screenshots/desktop-narrow-sidebar.png) |

![Settings › Backup and restore: export and import of the configuration](docs/screenshots/desktop-settings-backup.png)

More in [docs/screenshots](docs/screenshots/).

## Get ZE Browser

There is no published release yet. Build the portable app on **Windows 10 or 11 (x64)**:

1. Install **Node.js 24 or newer** (LTS) from <https://nodejs.org>, or run
   `winget install OpenJS.NodeJS.LTS`.
2. Get the source code. Until the first release it lives on the `develop` branch:
   `git clone -b develop https://github.com/ppaz0cush/ZEBrowser.git` — or download that branch as a
   ZIP from GitHub and extract it.
3. Double-click **`Build-Portable.bat`** in the source folder. It checks the prerequisites,
   installs the exact dependency versions, runs all checks and tests, builds the app and tests the
   result. During the end-to-end tests, ZE Browser windows with test pages open and close by
   themselves — let them run. (`Build-Portable.bat -Quick`, from a command prompt, skips E2E and UI tests.)
4. The result is in `release\verified\`:
   - `ZE Browser\` — the portable app, ready to use;
   - `ZE-Browser-<version>-portable-win-x64.zip` — the same folder as a ZIP;
   - `ZE-Browser-<version>-release.json` and `SHA256SUMS` — verified release metadata and checksums.

Builds are not code-signed, so Windows SmartScreen may warn the first time: choose
**More info → Run anyway** ([troubleshooting](docs/troubleshooting/README.md)).

## Using the portable app

1. Copy the `ZE Browser` folder to any place where you can write files — for example
   `D:\Apps\ZE Browser`, your Documents folder or a USB drive (not `C:\Program Files`). Do not use
   it inside the generated build target: a later build refuses to replace a used target.
   Existing copies elsewhere in `release\` and `dist\` are never deleted by packaging.
2. Start it with `Start.bat` (or `app\ZE Browser.exe`).
3. Add your first account (a name and the website's address) and sign in on the website as usual.

Starting ZE Browser again brings the open window to the front. Copies in different folders run
independently, each with its own data.

### Your data folder

At first start ZE Browser creates `data\` next to `app\`. It holds your logins, so treat it like a
browser profile, and keep it when you update or move ZE Browser. Settings › About shows it and
opens it.

| In `data\` | Contents |
|---|---|
| `application.db` | Groups, accounts, open tabs, settings, remembered permissions |
| `browser\` | Website data; each account's login session is in `browser\Partitions\<account id>` |
| `backups\` | Automatic copies of the settings (`automatic\`, newest five), copies made before upgrades and imports, and damaged files set aside (`damaged\`) |
| `logs\` | `main.log` — website addresses are reduced to the site (for example `https://www.facebook.com`) |
| `adblock\` | Cached filter lists |

### Moving to another PC or Windows user

- **Copy the whole `ZE Browser` folder**, including `data\`. Groups, accounts, tabs and settings
  come along. Login cookies are encrypted with a key of your Windows user, so on another PC or
  Windows user the websites will usually ask you to sign in again.
- **Or export and import:** Settings › Backup and restore › *Export…* saves a `.json` file with your
  groups, accounts and settings (never logins, cookies, passwords or history). On the other computer
  choose *Import…*, check the preview, confirm, and sign in to each account once.

### Updating

Settings > About > **Check for updates**, then **Download and restart** when a newer stable release
is available. Finish calls/downloads and save website drafts first. Checks and downloads never
start automatically; development/custom-data profiles cannot replace program files.

Or close ZE Browser and drag a trusted `ZE-Browser-…-portable-win-x64.zip` onto `Update.bat`.

`app\` is replaced and `data\` is left untouched. The previous version stays in `app.previous\`
until the next update, and is restored automatically if the update fails. When needed, the new
version upgrades the settings database on its first start, after saving a copy in `data\backups\`.
An older version will not open data that a newer version has upgraded.
Interrupted program-file replacement is recovered through `Start.bat`; it never resets your data.
After the new version has migrated the database, an older program may require its pre-upgrade
database backup rather than an automatic downgrade. Details: [release procedure](docs/releases/README.md).

## Privacy

- No telemetry, analytics or crash reports. No app account, no cloud, no own server.
- ZE Browser never reads, stores or exports website passwords; logins stay in each account's own
  storage on your computer.
- The app itself contacts ad-block filter servers and, only on your explicit update actions,
  GitHub Releases and its download CDN. Update requests carry no website cookies.
  Everything else is traffic of the websites you open. An automated test records all network
  connections of a session to check this (spell checking, for example, downloads nothing).

Details, and how to report a security problem: [SECURITY.md](SECURITY.md).

## Known limitations

- No published release yet; builds are unsigned (SmartScreen warning).
- Some sign-in providers, notably "Sign in with Google", may refuse ZE Browser because it identifies
  itself honestly as an Electron-based browser ([#64],
  [decision 0008](docs/decisions/0008-default-user-agent.md)). Use the website's own login instead.
- Windows notification settings and Focus Assist can suppress banners. Enable the optional
  notification shortcut in Settings if delivery fails. Persistent service-worker/push notifications
  and rich action buttons are not supported.
- Remembered website zoom is a Chromium profile preference, not part of configuration-only exports.
- Screen sharing requests are refused ([#67]).
- While a menu or dialog is open, the page area is blank ([#65]).
- The ad blocker filters network requests only; empty ad spaces can remain.
- ZE Browser bundles its own Chromium: security fixes arrive with new ZE Browser versions, and
  updating is manual.

More in [docs/troubleshooting](docs/troubleshooting/README.md) and
[docs/product/discovered-edge-cases.md](docs/product/discovered-edge-cases.md).

## For contributors

Development uses **Windows Node.js 24+** — the app, Electron and the test browsers are Windows
programs. From WSL, run npm through `scripts/win-npm.sh` (for example
`scripts/win-npm.sh run verify`); never mix Linux and Windows `node_modules`.

| Command | What it does |
|---|---|
| `npm run setup` | Install the locked dependencies and the Electron runtime |
| `npm run dev` | Desktop app with hot reload; data in `.local\dev-data` |
| `npm run dev:ui` | The UI in a normal browser with sample accounts ("mock mode") |
| `npm run verify` | Formatting, lint and architecture rules, type check, unit, integration, end-to-end and UI tests |
| `npm run package -- --smoke-test` | Portable folder, ZIP, manifest and checksums in `release\verified\`, smoke-tested |
| `npm run release:verify` | Verify artifact size/checksums; `-- --for-publication` also requires a stable clean-source build |

Start with [AGENTS.md](AGENTS.md) (workflow for people and AI agents), then
[ARCHITECTURE.md](ARCHITECTURE.md) and [docs/testing](docs/testing/README.md). Ideas and bugs are
welcome as [GitHub Issues](https://github.com/ppaz0cush/ZEBrowser/issues); for security problems
see [SECURITY.md](SECURITY.md) instead.

## Documentation

| Document | Contents |
|---|---|
| [PRODUCT.md](PRODUCT.md), [REQUIREMENTS.md](REQUIREMENTS.md) | Vision, scope, owner decisions; mandatory requirements |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Layers, processes, data flows, contracts, decision index |
| [SECURITY.md](SECURITY.md) | Security design, privacy, reporting vulnerabilities |
| [docs/decisions/](docs/decisions/README.md) | Architecture decision records |
| [docs/architecture/persistence.md](docs/architecture/persistence.md) | Database, migrations, backup format |
| [docs/testing/](docs/testing/README.md) | Test suites, commands and rules |
| [docs/troubleshooting/](docs/troubleshooting/README.md) | Common problems and solutions |
| [docs/references.md](docs/references.md), [docs/product/](docs/product/reference-behaviors.md) | Reference products, adopted behaviours, edge cases |
| [docs/research.md](docs/research.md) | Research notes from the v0.1 prototype phase |
| [docs/benchmarks/](docs/benchmarks/) | Performance measurements |
| [CHANGELOG.md](CHANGELOG.md) | Changes per version |
| [docs/releases/README.md](docs/releases/README.md) | Owner-gated build, tag, verification and publication workflow |

## Licence

The licence is still to be decided ([#3]).

[#3]: https://github.com/ppaz0cush/ZEBrowser/issues/3
[#32]: https://github.com/ppaz0cush/ZEBrowser/issues/32
[#37]: https://github.com/ppaz0cush/ZEBrowser/issues/37
[#50]: https://github.com/ppaz0cush/ZEBrowser/issues/50
[#61]: https://github.com/ppaz0cush/ZEBrowser/issues/61
[#62]: https://github.com/ppaz0cush/ZEBrowser/issues/62
[#64]: https://github.com/ppaz0cush/ZEBrowser/issues/64
[#65]: https://github.com/ppaz0cush/ZEBrowser/issues/65
[#67]: https://github.com/ppaz0cush/ZEBrowser/issues/67
