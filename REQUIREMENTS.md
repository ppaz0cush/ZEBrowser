# Product-wide requirements

Mandatory for every feature. A change that conflicts with these requirements needs an explicit
owner decision recorded in [PRODUCT.md](PRODUCT.md).

## Platform and distribution
1. Windows 10/11 desktop application (x64).
2. Portable: runs from a folder without installation or administrator rights.
3. Application files and personal data are separate; personal data lives in a data folder next
   to the application by default and survives upgrades.
4. A clean checkout builds with one documented command; builds are reproducible from the lockfile.
5. No paid services. Builds may be unsigned.
5a. The portable app needs no Node.js or development tools to run; test infrastructure, sample
    data and the development server are never part of the package.
5b. Development, automated-test and personal data use separate folders; builds never touch personal data.

## Accounts and sessions
6. Every account has its own isolated, persistent browser session (cookies, storage, cache);
   nothing is shared between accounts.
7. Any account in an expanded group is reachable with exactly one click; switching must not
   require menus, dialogs or workspace changes.
8. The active account is always identifiable (highlight in the sidebar and in the toolbar).
9. Accounts of the same website are distinguishable without hovering (name plus avatar/colour).
10. Deleting an account asks for confirmation and removes its local session data.

## Privacy and security
11. No application telemetry, analytics or crash reporting to third parties.
12. No application account, registration, cloud sync or remote backend.
13. The application never reads, stores or exports website credentials; there is no password manager.
14. The only network traffic initiated by the application itself (not by websites) is the
    owner-triggered update check and ad-block filter downloads.
15. Web content runs sandboxed with context isolation; web pages never get Node.js access.
16. Website permissions (camera, microphone, notifications, location…) are asked, never silently granted.
16a. Camera and microphone are separate permissions; screen sharing needs a choice of screen or window
     every time and is never remembered. Website popups cannot hide their frame, origin or close button.
17. Ad blocking is a single global setting; there are no per-account, per-tab or per-site rules.
17a. No browser identity spoofing or detection-evasion features (default user agent; see issue #64).
17b. Links to other applications (mailto:, tel:, app links) open only after confirmation; protocols
     known to be dangerous are refused.

## Data and compatibility
18. Configuration is versioned; newer versions migrate older configuration automatically and
    keep a backup of the previous file; a failed migration changes nothing, and data written by a
    newer version is never modified or reset.
19. Exports contain configuration only (groups, accounts, names, ordering, icons, avatars,
    preferences) — never cookies, sessions, passwords or history.
20. Imports are validated and previewed; replacing the configuration requires confirmation and
    a failed import leaves the current configuration unchanged.
21. Backups from any released version can be imported by later versions.

## Experience
22. Compact desktop UI; dark theme default and a light theme; native Windows font.
23. Every icon-only control has a tooltip and an accessible name; keyboard focus is visible.
24. Usable at 1366×768 and at 125 %/150 % Windows display scaling.
25. Error, empty and loading states are explained in plain language.

## Performance
26. Accounts not used since start-up are not loaded until selected (lazy loading).
27. Idle accounts can sleep automatically; accounts can be excluded ("never sleep").
28. Switching to an awake account is instant (no reload).

## Engineering
29. The UI depends on typed service contracts, not on Electron or storage APIs directly.
30. Every feature is verified by automated tests where practical; tests never use real website accounts.
31. The project must stay workable for any AI coding agent; follow [AGENTS.md](AGENTS.md).
32. The build and the application never depend on the temporary reference repositories.
33. Changes follow the long-term engineering principles in [AGENTS.md](AGENTS.md) § 13 (stability,
    modularity, feature development, data compatibility, AI independence).
