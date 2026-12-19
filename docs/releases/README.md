# Portable release procedure

This is the release workflow for #62. Preparing a build does **not** approve, merge or publish it.
The owner must accept the functionality and approve the release source first — or have delegated
that decision explicitly (record the delegation in PRODUCT.md and the release notes).

## Before preparing a release

- Confirm owner acceptance (or recorded delegation) of the release scope and the relevant GitHub issues.
- Check `npm audit` against [docs/security/dependencies.md](../security/dependencies.md) and repeat a
  security review after larger changes ([last review](../security/review-2026-12-19.md)).
- Use an owner-approved commit on `main`; never publish directly from unreviewed `develop`.
- Choose a stable version such as `1.0.0`; development versions such as `1.1.0-dev` are not stable releases.
- Update `package.json`, the lockfile, CHANGELOG and the release notes in a reviewed pull request.
- Keep database migrations immutable and run the historical database and backup fixtures.

Version numbers are independent: the application version, database schema version and
configuration-backup version need not change together.

## Standard path: the Release workflow

Releases are built on a clean GitHub-hosted Windows runner by
[`.github/workflows/release.yml`](../../.github/workflows/release.yml), so every release is
reproducible from its tag and records its exact source commit.

1. On `develop`: set the version (`npm version X.Y.Z --no-git-tag-version`), move the CHANGELOG
   `[Unreleased]` entries to `[X.Y.Z] — date`, and add the release notes
   `docs/releases/notes/vX.Y.Z.md` (copy the previous notes; keep the placeholders `__ZIP_SHA__`,
   `__COMMIT__` and `__RUN_URL__`, which the workflow fills in).
2. Run `npm run verify:release`, open a pull request to `main`, wait for CI, merge (merge commit).
3. Tag the merge commit on `main` and push the tag:
   `git tag -a vX.Y.Z <main-commit> -m "ZE Browser X.Y.Z"` and `git push origin refs/tags/vX.Y.Z`.
4. The workflow checks that the tag matches `package.json`, runs the full release verification,
   runs `npm run release:verify -- --for-publication` and creates a **draft** release with the ZIP,
   manifest and `SHA256SUMS`.
5. Download the draft's assets again and check them against `SHA256SUMS`; read the notes.
6. Publish: `gh release edit vX.Y.Z --draft=false --latest`.

## Local build (fallback)

Use Windows Node.js 24 or newer and the committed lockfile. From WSL run npm with
`scripts/win-npm.sh`. Git must be on the Windows `PATH`; otherwise the manifest cannot record the
source commit and `--for-publication` refuses the artifacts.

1. Start from a clean checkout of the approved source commit.
2. Run `npm run setup` to install the locked dependencies and Electron runtime.
3. Run **`npm run verify:release`**. Keep its actual test results and the source commit as release evidence.
4. Verify the generated ZIP, release manifest and checksums with `npm run release:verify -- --for-publication`.
5. Extract the ZIP into a writable folder outside the repository. Start it without Node.js or a
   development server, including from a path containing spaces and non-ASCII characters.
6. Verify a portable update using a disposable existing configuration and website-session fixture.
   Account names, ordering, preferences and existing website data must survive.
7. Review the package contents: no personal data, test website, test accounts, credentials,
   development server or reference-repository files.
8. Confirm unsupported newer database/backup versions are refused without resetting data.
9. Record unresolved limitations; unsigned builds must disclose the Windows SmartScreen warning.

Artifacts are generated in `release/verified/`. The build refuses to replace that target if it
contains a used application's data or unknown files. Other `release/` and `dist/` contents are
never recursively deleted. Move a used target outside the build directory and use its `Update.bat`.

## Release artifacts

For version `1.0.0`, attach the generated files together:

| File | Purpose |
|---|---|
| `ZE-Browser-1.0.0-portable-win-x64.zip` | Portable Windows application |
| `ZE-Browser-1.0.0-release.json` | Version, platform, architecture, artifact name, size and SHA-256 |
| `SHA256SUMS` | Human-readable checksums for the ZIP and manifest |

A checksum detects corruption; it is **not** a publisher signature. The application accepts
updates only from this repository over HTTPS and checks the release metadata before replacement.

## After publication

1. Verify the public release API exposes the new stable release and its assets
   (`gh api repos/ppaz0cush/ZEBrowser/releases/latest`), then run `npm run release:check-live`
   on Windows: it builds this source as version 0.0.1 and lets it find, download (through GitHub's
   real CDN redirect), verify and install the published release. The fixture server of the normal
   tests cannot prove GitHub's behaviour — v1.0.0 passed every local test but could not download
   from GitHub (fixed in 1.0.1). If the check fails, fix it and publish a new patch version.
2. Update GitHub Project **Released Version** and Status = **Released** only for accepted
   functionality actually included in this published build; close those issues with a link to the
   release. A merged PR or closed issue is not proof of release.
3. Update the *Status and releases* section of the wiki page (AGENTS.md § 14).
4. On `develop`, set the next development version (for example `X.Y+1.0-dev`) with the first change.

Never replace published artifact contents silently. A correction needs a new version and release.

## Release record

Keep the source commit, tag, checksum values, CI URL, verification results, known limitations and
owner approval in the release notes or linked release issue. Do not create another backlog.
