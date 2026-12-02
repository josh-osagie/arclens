---
name: arclens-release
description: Release checklist for Arclens: pre-release verification, clean dist build, npm auth check, release scripts, and GitHub Release notes.
---

# Arclens Release Workflow

Run this checklist from `main` after merging the release PR.

## 1. Pre-flight checks

1. Confirm clean working tree on `main`:
   ```powershell
   git checkout main && git pull
   git status -sb
   ```
   Do not run `pnpm release:*` with uncommitted feature changes—`scripts/git-release-tag.mjs` runs `git add -u`.

2. Verify `package.json` `"version"` is strict 3-part semver (e.g. `2.5.0`, not `2.5`).

3. Verify npm authentication:
   ```powershell
   npm whoami
   ```
   If `E401`, run `npm login` first (unauthenticated `npm publish` fails with `E404`).

## 2. Quality gates & clean build

1. Run tests and formatting:
   ```powershell
   pnpm test && pnpm format:check
   ```
2. Remove `dist/` so deleted source files do not leave stale `.js` artifacts in the npm tarball:
   ```powershell
   Remove-Item -Recurse -Force dist -ErrorAction SilentlyContinue
   ```

## 3. Publish & tag

- **Already bumped `package.json`:**
  ```powershell
  node scripts/release.mjs publish --dry-run
  pnpm release:publish
  ```
- **Auto-bump `package.json` (`patch` | `minor` | `major`):**
  ```powershell
  pnpm release:minor
  ```

## 4. Create GitHub Release with release notes

Always include concise, **user-facing** release notes (do not rely solely on `--generate-notes`, which omits direct commits when no PRs were merged):

1. Inspect commits since the previous tag:
   ```powershell
   git log <prev-tag>..v<version> --oneline
   ```
2. Create the release with `--notes` (or `--notes-file`) grouped under **Added**, **Changed**, and **Fixed**, plus the **Full Changelog** compare link (`https://github.com/josh-osagie/arclens/compare/<prev-tag>...v<version>`):
   ```powershell
   gh release create v<version> --title "v<version>" --notes "<user-facing release notes>"
   ```
3. **Never include internal or sensitive details** in public release notes: omit `.gitignore` changes, internal file paths, marketing/site config, deployment URLs, env vars, or repo/tooling housekeeping. Only include changes that matter to `arclens` users.
