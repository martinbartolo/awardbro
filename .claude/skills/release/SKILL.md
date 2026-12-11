---
name: release
description: Release AwardBro from dev to main (production, awardbro.com) with the release check, a release PR, the merge and the checks after the deploy. Use when asked to release, ship to production, cut a release, or open the release PR.
---

# Release `dev` to `main`

This carries out "Releasing" in `docs/development.md`. Production is what hosts use, so stop for the user's go-ahead before the merge. Ask before releasing if a live show may be about to run.

## 1. See what's in it

- `git fetch origin`, then `git log --oneline origin/main..origin/dev`. Nothing there: nothing to release.
- The issues it ships come from the PRs merged into `dev` since the last release:

  ```bash
  since=$(git log -1 --format=%cI origin/main)
  gh pr list --base dev --state merged --search "merged:>${since%%+*}" --json number,title,body \
    -q '.[] | "#\(.number) \(.title) | \(.body | [scan("(?i)(?:fixes|closes) (BAR-[0-9]+)")[]] | join(","))"'
  ```

  Compare with the commit list: a commit that came without a PR (Dependabot, a direct push) still ships.
- Migrations in it: `git diff --stat origin/main origin/dev -- prisma/migrations`. Read each one: they run against production during the build, can't be rolled back, and must be backwards compatible (add first, remove in a later release).
- Dependabot security PRs target `main` directly: never merge one there. Cherry-pick it onto a branch from `dev` and take it through `/bar` instead.

## 2. Check `dev`'s preview

- Confirm the preview is built from `dev`'s latest commit:
  `gh api repos/martinbartolo/awardbro/commits/$(git rev-parse origin/dev)/status -q '.statuses[] | select(.context=="Vercel") | .state'` is `success`.
- Run the release check against it: `node scripts/release-check.ts https://awardbro-git-dev-bartolo.vercel.app`. It creates its test shows and deletes them. Every check must pass. A failure blocks the release: find out why, and fix it on `dev` with `/bar`.
- Things the script can't see (how pages look, the reveal animation, phone layout) need a look in the browser at phone size when the release changes them. Ask the user to do it, or do it with Claude in Chrome (Windows browser).
- If the release adds something hosts or voters can see that the script doesn't cover, add checks for it to `scripts/release-check.ts` (in a PR into `dev`, naming the issue).

## 3. Open the release PR

`gh pr create --base main --head dev --title "Release YYYY-MM-DD"` (today's date), with a description that lists:

- the Linear issues it ships, one line each with the PR number, without "Fixes" (they're closed already)
- anything hosts will notice
- the migrations, or "No migrations"
- the release check's result on `dev`'s preview

## 4. Check the PR's own CI run

`gh pr checks` mixes the PR's run with the earlier run from the push to `dev`, which compares against a different commit and may have skipped jobs. Check the PR's run itself: `gh run list --commit <head sha> --event pull_request`, then `gh run view <id>`. **All checks** and **Vercel** must pass there.

## 5. Merge, when the user says so

Tell the user the release is ready (the link, what it ships, the release check and CI results) and wait for them to say to merge. Then `gh pr merge <n> --merge`: a merge commit, never rebase or squash, so `dev` and `main` keep a shared history.

## 6. After the deploy

- Wait for the production deployment: `vercel ls --environment production` (or the `main` commit's Vercel status as in step 2).
- The build log shows the migrations applied, or "No pending migrations": `vercel inspect <deployment url> --logs`.
- Run the release check against production: `node scripts/release-check.ts https://www.awardbro.com`.
- Watch for errors for about 10 minutes: `vercel logs --environment production --since 15m --query 'level:error'`.

## 7. If something is wrong

`vercel rollback` restores the previous production deployment at once (it does not undo migrations). Tell the user straight away, then fix forward on `dev` with `/bar`.

## 8. Report

Tell the user what shipped, the checks on production, and anything to watch. Update the milestone memory if one tracks these issues.
