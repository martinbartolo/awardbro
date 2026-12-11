---
name: bar
description: Make a change to AwardBro for a Linear issue, from branch to merged PR. Use when asked to work on, start, pick up, continue or fix a BAR issue (for example "/bar BAR-83", "work on BAR-81", "do the next issue in milestone 6"), or to make any code change in this repo that will become a PR.
argument-hint: BAR-x
---

# Make a change for a BAR issue

This carries out "Making a change" in `docs/development.md`, which stays the source of truth for people. Go through every step in order. Stop and ask the user only where a step says so.

## 1. Read the issue

- `get_issue` for the issue in the arguments (and `list_comments`): what's wrong, the **Done when** list, the Agent notes, its relations. If it's blocked by an open issue, say so and stop.
- No issue given: ask which one, or offer the next unblocked Todo issue in the lowest-numbered open milestone.
- No issue exists for the work yet: file one first with `/file-issue`.

## 2. Branch

- Use the issue's `gitBranchName`, from `origin/dev` (`git fetch origin` first).
- If the main checkout (`~/dev/awardbro`) has uncommitted work or is on another issue's branch, work in a worktree instead of touching it: `git worktree add ../awardbro-bar<n> -b <branch> origin/dev`, then copy `.env.local` into it and run `pnpm install`. Remove the worktree after the merge (step 9).
- Move the issue to In Progress.
- Check `git branch --show-current` before the first commit. A hook refuses pushes to `dev` and `main`; if it fires, switch to the feature branch, never work around it.

## 3. Read what the change needs

Read the parts of `docs/architecture.md` the change touches (data model, scoring, access, live updates) and the relevant section of `docs/development.md` (database, integration tests, end-to-end tests) before writing code. The Next.js in this repo is newer than your training data: check `node_modules/next/dist/docs/` for any Next API you use (`AGENTS.md`).

## 4. Build it in logical commits

- Commit each logical step as it's done, each building and making sense on its own. Run `pnpm check` and `pnpm test` before every commit.
- Write tests for anything with logic: unit tests next to the code, integration tests for API behaviour (`*.integration.test.ts`), end-to-end tests for whole flows (`e2e/`).
- A new mutation must be listed in `manage-access.integration.test.ts` and `events.integration.test.ts`, which fail otherwise.
- Schema change: create the migration against a throwaway Neon branch (`docs/development.md`, "Database"), never the shared `dev` branch.
- Findings while you work: fix small ones in this PR if they touch the same code, even if they were there before, as their own commit listed in the PR. File a new issue (`/file-issue`) only for separate scope, a schema change, a large refactor, or work that waits on something else.

## 5. Review the finished diff

Skip this for changes that are only docs or config.

1. Run `/simplify` and apply what's worth keeping.
2. Run `/code-review high --max-findings all`. Fix the real findings; note each skipped one and why, for the PR.
3. Run `/security-review` when the change touches auth, cookies, user input or database queries.
4. Check the diff against the issue's **Done when** list, item by item. Anything not done is either done now or explained in the PR.

Commit fixes as you go, into the commit they belong to when that's clearer: `git commit --fixup <sha>`, then `git rebase --autosquash origin/dev`.

## 6. Run the slow checks once, on the final code

- `pnpm build`. Then `pnpm test:integration` if the API or schema changed, and `pnpm test:e2e` if anything the pages are built from changed.
- Both suites need the local test database: `pnpm db:test:start`, then `TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/awardbro_test"`, and always `pnpm db:test:stop` when done, even after a failure.
- A build and the e2e tests can run beside the user's `pnpm dev` (port 3000): it works in `.next/dev`, which builds don't touch. They do replace the rest of `.next`, so stop any `pnpm start` of your own first. If the dev server ever answers 500s after a build, tell the user to restart it.
- Don't change files while a suite runs. If a suite fails twice for a reason outside the code (database, network, timeout), stop and tell the user the cause instead of running it a third time.
- Stopping a background server or test run on Windows: kill the whole process tree (`taskkill /PID <pid> /T /F`), or its child keeps the port.

## 7. Open the PR

Push by name: `git push -u origin <branch>`. Open a PR into `dev` (`gh pr create --base dev`), titled as the change, with:

- `Fixes BAR-x` (only IDs this PR works on: Linear links every ID it sees)
- **Summary:** what changed and why
- **How it was tested:** which checks and suites ran, and what was checked by hand
- **Review:** what `/simplify`, the code review and the security review found, what was fixed, and each skipped finding with its reason
- **Screenshots** when hosts or voters can see the change: before (the `dev` preview, or production) and after (this PR's preview), same show and viewport, phone width (390×844) for voter screens. Take them with the Impeccable skill's `scripts/impeccable shot <url> --viewport 390x844 --out <dir>`. Otherwise write "No visible change".

No AI attribution anywhere in commits or the PR.

## 8. Wait for the checks

- `gh pr checks <n> --watch`: **All checks** (CI) and **Vercel** must pass.
- UI changes: check them on the PR's Vercel preview in the browser, at phone size for voter screens. With Claude in Chrome, select the Windows browser first (`list_connected_browsers`), and set up shows through the API rather than typing into forms.
- If CI fails, fix and push; don't re-run a failing job hoping it passes.

## 9. Merge, when the user says so

- Tell the user the PR is ready, with its link and the check results, and wait for them to say to merge.
- Then `gh pr merge <n> --rebase` (rebase-merge, so each commit lands as it is). The branch is deleted on GitHub, and Linear moves the issue to Done.
- Clean up: remove the worktree if you made one (`git worktree remove ../awardbro-bar<n>`), and delete the local branch.
- If a milestone or plan memory tracks this issue, update it.
