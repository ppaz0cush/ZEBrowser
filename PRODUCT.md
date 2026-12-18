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
notifications, find, zoom, fullscreen), sleeping accounts, global ad blocking, backup and
restore, portable distribution, manual update check.

**Out of scope:** sync or any cloud service, application accounts/registration, telemetry,
password manager, remote backend, browser extensions store, split view, translation,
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

## References

Biscuit Browser is the primary functional reference; Zen Browser, Sidebery, Min, Ferdium,
Electron Fiddle, the Ghostery adblocker and shadcn/ui were studied for specific aspects (see
[docs/research.md](docs/research.md)). References are inspiration only: no code, assets or
branding are copied, and the project does not depend on them.

## Status

- **v0.1 Interactive UI Prototype** — implemented locally (mock data, no real websites);
  awaiting the owner's formal acceptance. Its code is not yet published.
- Planning for v0.2 onwards is tracked in the [GitHub Project](https://github.com/users/ppaz0cush/projects/2).
