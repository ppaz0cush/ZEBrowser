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

## Build and verify

Use Windows Node.js 24 or newer and the committed lockfile. From WSL run npm with
`scripts/win-npm.sh`.

1. Start from a clean checkout of the approved source commit.
2. Run `npm run setup` to install the locked dependencies and Electron runtime.
3. Run **`npm run verify:release`**. Keep its actual test results and the source commit as release evidence.
4. Verify the generated ZIP, release manifest and checksums with `npm run release:verify`.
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

## Owner-gated tag and publication

Only after owner approval:

1. Confirm the exact source commit is on `main`, its CI passed, and the worktree is clean.
2. Create and push an annotated tag that matches `package.json`, for example:
   `git tag -a v1.0.0 <approved-commit> -m "ZE Browser 1.0.0"` and
   `git push origin refs/tags/v1.0.0`.
3. Create a draft release from that tag with the verified artifacts and reviewed release notes:

```text
gh release create v1.0.0 release/verified/ZE-Browser-1.0.0-portable-win-x64.zip release/verified/ZE-Browser-1.0.0-release.json release/verified/SHA256SUMS --verify-tag --draft --title "ZE Browser 1.0.0" --notes-file <reviewed-release-notes>
```

4. Verify the draft's tag, source commit, filenames, sizes and SHA-256 values against the local
   artifacts. Download them again and verify their checksums.
5. Ask the owner to approve publication. Publish through GitHub's release UI or
   `gh release edit v1.0.0 --draft=false --latest`.
6. Verify the public release API exposes the expected stable release and assets. Exercise
   **Check for updates** from the preceding portable version.
7. Update GitHub Project **Released Version** and Status = **Released** only for accepted
   functionality actually included in this published build. A merged PR or closed issue is not
   proof of release.

Never replace published artifact contents silently. A correction needs a new version and release.

## Release record

Keep the source commit, tag, checksum values, CI URL, verification results, known limitations and
owner approval in the release notes or linked release issue. Do not create another backlog.
