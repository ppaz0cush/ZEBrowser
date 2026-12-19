# ZE Browser — Product

> Working name. This document describes the product vision and scope. Mandatory rules are in
> [REQUIREMENTS.md](REQUIREMENTS.md); technical decisions in [ARCHITECTURE.md](ARCHITECTURE.md).

## Vision

A lightweight, portable Windows browser for people who must keep **many independent logins to
the same websites** — for example 6 Facebook and 6 VOZ accounts — open at the same time, and
switch between them with **exactly one click**. Regular browsing stays in Chrome or Edge; ZE
Browser is dedicated to multi-account work.

## Primary user

The owner: one person on a Windows PC managing roughly 10–40 website accounts daily. The source
code is public, but the product is designed for personal use, not for teams or enterprises.

## Core use cases

1. Open any configured account with one click from a permanent sidebar — no workspace,
   profile picker, dropdown or extra window.
2. Recognise at a glance which account is active and tell apart accounts of the same website
   (name, colour, avatar, website badge).
3. Stay signed in to every account independently across restarts (isolated, persistent sessions).
4. Use several tabs inside each account; each account keeps its own tabs and navigation.
5. Keep memory and CPU low: idle accounts sleep and wake with one click.
6. Organise accounts in groups and order them; customise names, colours, icons and avatars.
7. Export the configuration and import it on another PC or after reinstalling; upgrades keep
   existing configuration.
8. Run without installation, accounts, cloud services or costs.

## Scope

**In scope:** account management, isolated sessions, sidebar, per-account tabs, standard
browser navigation and web features (login popups, downloads, uploads, permissions,
notifications, find, zoom, fullscreen), sleeping accounts and memory
use per account, clearing one account's website data, global ad blocking, backup and restore,
portable distribution, manual update check.

**Out of scope:** sync or any cloud service, application accounts/registration, telemetry,
password manager, remote backend, browser extensions store, split view, translation, screen sharing
(until Electron can restrict legacy desktop capture),
workspaces that hide accounts, per-tab or per-site ad-block rules, enterprise/team features.

## Owner decisions

| Date | Decision |
|---|---|
| 2026-12-18 | Layout A "Workbench": permanent sidebar with two-line account rows, Chrome/Edge-style tab strip and toolbar |
| 2026-12-18 | Account colours as in the prototype palette; dark theme default, light theme available |
| 2026-12-18 | No mute or volume control; a read-only "playing audio" indicator is acceptable |
| 2026-12-18 | Ad blocking is one **global** setting for all accounts and websites |
| 2026-12-19 | Unsigned builds are acceptable (Windows SmartScreen warns on first run) |
| 2026-12-19 | Updates: manual "Check for updates" button only (GitHub Releases); the app never contacts the internet by itself for updates |
| 2026-12-19 | Prototype code is published later in an owner-defined repository structure |
| 2026-12-19 | Repository structure defined by the owner (src/core, modules, infrastructure, renderer, preload, bootstrap; tests by kind) — implemented |
| 2026-12-19 | Draft PR #69 reviewed and merged into `main` by the owner |
| 2026-12-19 | **Delegation:** complete the product, publish releases, close all issues; the agent may merge to `main` and decide open product questions. The owner reads only the wiki page *ZE Browser*; repository Markdown serves AI agents |
| 2026-12-19 | Long-term engineering principles adopted (AGENTS.md § 13); optional features do **not** need to be switchable or removable |
| 2026-12-19 | Decided under the delegation: licence MIT (#3); honest default user agent (#64); idea #46 (memory per account) included in v1.0; idea #67 (screen sharing) withdrawn after the code review — Electron 45 cannot stop websites from bypassing a picker, so screen capture stays refused |

### Assumptions made autonomously (overnight build, 2026-12-19) — accepted under the delegation

| Topic | Assumption | Revisit |
|---|---|---|
| Brief vs. earlier decisions | The overnight brief listed per-account adblock and muting accounts; the earlier explicit owner decisions (global adblock only, no mute) were kept | Tell us if the brief should win |
| Sign-in providers | Default (honest) Electron user agent; Google sign-in may refuse embedded browsers | Issue #64 |
| Sleeping | Default idle time 15 minutes (provisional); never while audio, camera/microphone, downloads or popups are active | After real use |
| Storage | SQLite instead of the earlier "versioned JSON file" proposal (brief preference; safer transactions) | — |
| Adblock engine | Ghostery's core filter engine with network filtering only (its Electron adapter breaks with many sessions) | Cosmetic filtering later |
| Updates | Manual in-app check against stable GitHub Releases; verified Download and restart, or Update.bat. No automatic checks and no own backend | #61 |
| Notification delivery | Main-process account-labelled notifications; click routes to the account/tab, including sleeping accounts. Optional Windows shortcut setup is explicit and independent per portable copy | #37 |
| Website zoom | Chromium already persists independent website zoom within each account. Verified rather than adding competing storage; profile preferences are not configuration exports | #32 |
| Release preparation | Checksummed artifacts and an owner-gated release procedure are implemented. Nothing is published or accepted automatically | #62 |
| Notification settings | "Badge only" and "Off" (per account) and the app-wide switch also block desktop pop-ups of websites that were allowed before; the option "Show unread badge" was renamed "Badge and pop-ups" | #37 |
| Damaged settings | Automatic verified copies (newest 5, about a minute after a change and on close); a damaged or missing settings file asks before restoring the newest usable copy (default) or starting empty; the damaged file is kept | #56 |
| Spell checking | Kept on in web pages: measured to download nothing on Windows (network-log test) | If that changes |
| Security reports | GitHub private vulnerability reporting switched on for the repository (SECURITY.md relies on it) | — |

## References

Biscuit Browser is the primary functional reference; Zen Browser, Sidebery, Min, Ferdium,
Electron Fiddle, the Ghostery adblocker and shadcn/ui were studied for specific aspects (see
[docs/research.md](docs/research.md)). References are inspiration only: no code, assets or
branding are copied, and the project does not depend on them.

## Status

- **v1.0.1 — Stable personal release** (2026-12-19): all milestones v0.1–v1.0 complete; download
  from [GitHub Releases](https://github.com/ppaz0cush/ZEBrowser/releases). 1.0.1 fixes the in-app
  update download of 1.0.0 (update 1.0.0 once with `Update.bat`). The owner's overview and
  user guide: the wiki page [ZE Browser](https://github.com/ppaz0cush/ZEBrowser/wiki/ZE-Browser).
- New ideas and bugs: GitHub Issues → [GitHub Project](https://github.com/users/ppaz0cush/projects/2);
  engineering state: [docs/development/HANDOFF.md](docs/development/HANDOFF.md).
