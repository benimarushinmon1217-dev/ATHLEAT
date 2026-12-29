# ATHLEAT workspace history and recovery

Phase 08A established the first verified commit for this workspace, `9d4d2ac6e72730eba29cd9cb19eb1209bab34432`, on `main` in the [private ATHLEAT repository](https://github.com/benimarushinmon1217-dev/ATHLEAT). Earlier release verification proceeded on `dev/release-verification`.

## Source-control history snapshot — 2026-12-29

This section records the earlier reconciliation baseline and follow-up history. For the latest verified code commit and release checks, see [the continuation checkpoint](CONTINUATION.md).

This checkpoint started from aligned local and GitHub `main` branches at `96d1002` (`feat: improve local nutrition and tracking reliability`). Verified code changes were authored on the dedicated `feature/autonomous-product-deepening` branch, committed as `e94df66`, then fast-forwarded and pushed to `main` without a merge commit. The pre-existing untracked `.serena/` directory was preserved and excluded from the changeset.

The final reliability follow-up was then committed on `main` as `bcecdf1` (`fix: harden nutrition search and deletion verification`) and pushed to `origin/main` after a fresh fetch. The follow-up kept `.serena/` untracked and included only the reviewed source, tests, and progress documents. Its documentation checkpoint followed as `1d78be0`.

The Philippine food catalog and logged-food export regression follow-up was committed as `cca9c91` (`feat: expand sourced Philippine food references`), followed by the export route wiring test `fcda0a5`, the workout progression reliability fix `5c7c5e5`, the auth callback resilience fix `44da99d`, and AI estimate cancellation fix `1b45555`. These commits were fast-forwarded from `feature/local-philippines-food-expansion` to local and GitHub `main`; subsequent documentation-only checkpoints remain on that same fast-forwarded line. The pre-existing `.serena/` directory remains untracked and excluded.

Before initialization, the directory was backed up to `D:\Ramoel\BACKUPS\ATHLEAT_20261205_122510_441` with a restricted ACL. Hashes were verified for 308 files, including one private environment file. The environment file was excluded from Git. The first commit represents the reviewed source snapshot. If an older checkout is found, use the comparison procedure below to evaluate its lineage and changes before any reconciliation.

## Preserve an independent backup

From the detached workspace, choose a new sibling or private backup destination whose parent already exists.

```powershell
node scripts/snapshot-workspace.mjs 'D:\Ramoel\PORTFOLIO\ATHLEAT-release-backup'
```

The script refuses an existing destination or a directory inside the workspace. It copies application code and assets, migrations, documentation, development scripts and known root configuration files with a path manifest. It excludes environment files, private-key extensions, dependency and generated directories, browser state, and symbolic links. Review the manifest and inventory additional untracked files outside those paths. Preserve actual environment settings separately in an approved private location and keep them out of any reconciliation artifact.

## Compare without writing to either checkout

Substitute the confirmed checkout path. Inspect the intended remote and recent commits before trusting the checkout. Keep output local if the remote URL is sensitive.

```powershell
$source = (Resolve-Path -LiteralPath 'D:\Ramoel\PORTFOLIO\ATHLEAT').Path
$checkout = (Resolve-Path -LiteralPath '<confirmed ATHLEAT checkout>').Path
if ($source -eq $checkout) { throw 'Use a separate confirmed checkout.' }
git -C $checkout rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0) { throw 'The comparison target has no Git history.' }
git -C $checkout branch --show-current
git -C $checkout log -5 --oneline
git -C $checkout remote -v
git -C $checkout status --short --untracked-files=all

foreach ($path in @('src','public','supabase/migrations','tests','scripts','docs','package.json','package-lock.json','next.config.ts','tsconfig.json','vitest.config.mts','eslint.config.mjs','components.json','PROJECT_BLUEPRINT.md','AGENTS.md','.gitignore','README.md')) {
  $left = Join-Path $checkout $path
  $right = Join-Path $source $path
  if ((Test-Path -LiteralPath $left) -and (Test-Path -LiteralPath $right)) {
    git diff --no-index --no-ext-diff --name-status -- $left $right
    if ($LASTEXITCODE -gt 1) { throw "Comparison failed for $path." }
  } elseif (Test-Path -LiteralPath $right) {
    Write-Output "Source only: $path"
  } elseif (Test-Path -LiteralPath $left) {
    Write-Output "Checkout only: $path"
  }
}
```

A comparison exit code of 1 means files differ. Classify each changed path as matching, source only, checkout only, or overlapping. Inventory any other top-level files separately so unusual untracked work is preserved. The comparison reports names only and leaves both directories untouched.

## Reconcile after identifying the base

1. Preserve the detached workspace and the untouched checkout. Review the checkout’s tracked and untracked changes before creating a dedicated integration branch or isolated worktree from the intended base.
2. Bring over only reviewed changes. Merge overlapping source files manually. Treat checkout-only files as retained unless a deliberate removal is approved.
3. Keep `.env.local`, private keys, provider tokens, Supabase local state, dependency trees, build and browser artifacts, and browser session files outside the changeset. Use the environment example for configuration names. Check existing Git tracking as well as ignore rules.
4. Compare the resulting source to the detached snapshot and record any intentional differences. Run the local release command and the disposable database and browser gates. Review staged paths before committing.
