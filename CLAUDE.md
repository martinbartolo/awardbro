# AwardBro

Award show app: hosts build a show, voters vote from their phones, results are revealed on a big screen. Next.js 16 + tRPC + Prisma on Vercel and Neon.

Read what a task needs before changing code:

- How it works: `docs/architecture.md`. Data model, category types and scoring, running a show, the big screen, the vote page, identity and access, live updates, environment variables.
- How to work on it: `docs/development.md`. Setup, commands, workflow, database, integration and end-to-end tests, page speed, load test, environments.

## Workflow

Every change: `/bar BAR-x`, from the branch to the merged PR; no issue yet: `/file-issue` first. Releasing `dev` to `main`: `/release`. These user-level skills carry out "Making a change" and "Releasing" in `docs/development.md` with the values below.

- **Linear:** team BAR, project AwardBro (P-BAR-1). Milestone: the open numbered milestone the topic belongs to; upkeep with no end (dependency upgrades waiting on outside releases, Dependabot follow-ups, housekeeping) in **Maintenance**; bugs, follow-ups and anything unclear in the lowest-numbered open milestone. Labels: Bug, Improvement or Feature. Example of a complete issue: BAR-85.
- **Repository:** `martinbartolo/awardbro`. Base branch `dev`, production branch `main`. Change PR merge method: rebase (`gh pr merge --rebase`), so each commit lands as it is. Release PR merge method: merge commit (`gh pr merge --merge`), never rebase or squash, so `dev` and `main` keep a shared history.
- **Required checks:** **All checks** (CI) and **Vercel**.
- **Fast checks:** `pnpm check` (types and lint) and `pnpm test`, seconds.
- **Slow checks:** `pnpm build`, then `pnpm test:integration` when the API or the schema changed, and `pnpm test:e2e` when anything the pages are built from changed (`src/app`, components). A build and the e2e tests can run beside the user's `pnpm dev` (port 3000), which works in `.next/dev`; they replace the rest of `.next`, so stop any `pnpm start` of your own first. If the dev server answers 500s after a build, tell the user to restart it.
- **Test database:** needed by `pnpm test:integration` and `pnpm test:e2e`, not by the build. `pnpm db:test:start`, then `TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/awardbro_test"`; `pnpm db:test:stop` afterwards. Not a Neon branch ("Integration tests" in `docs/development.md`).
- **Worktree setup:** copy `.env.local` into it, then `pnpm install`.
- **Read before coding:** the parts of `docs/architecture.md` the change touches (data model, scoring, access, live updates) and the matching section of `docs/development.md` (database, integration tests, end-to-end tests). The Next.js here is newer than your training data: check `node_modules/next/dist/docs/` for any Next API you use (`AGENTS.md`).
- **Change rules:** the Rules below. A new mutation must be listed in `manage-access.integration.test.ts` and `events.integration.test.ts`, which fail otherwise. Integration tests are `*.integration.test.ts`, end-to-end tests are in `e2e/`. Prisma has no global install: `pnpm exec prisma …`.
- **Screenshots:** when hosts or voters can see the change: the same show and viewport before and after, phone width (390×844) for voter screens, taken with the Impeccable skill's `scripts/impeccable shot <url> --viewport 390x844 --out <dir>`.
- **Previews:** a branch's preview is linked from the PR's Vercel check; `dev`'s is `https://awardbro-git-dev-bartolo.vercel.app`. Built from a commit when `gh api repos/martinbartolo/awardbro/commits/<sha>/status -q '.statuses[] | select(.context=="Vercel") | .state'` is `success`.
- **Release check:** `node scripts/release-check.ts <url>`; production is `https://www.awardbro.com`. It creates its test shows and deletes them. It can't see how pages look, the reveal animation or phone layout.
- **Release rules:** read every migration in `git diff --stat origin/main origin/dev -- prisma/migrations`: they run against production during the build, can't be rolled back, and must be backwards compatible (add first, remove in a later release); list them in the release PR, or "No migrations". Dependabot security PRs target `main`: never merge one there; cherry-pick it onto a branch from `dev` and take it through `/bar`. Don't release when a live show may be about to run.
- **Hosting:** Vercel. Deploy status `vercel ls --environment production`, or the `main` commit's Vercel status as in "Previews"; build log `vercel inspect <deployment url> --logs` (migrations applied, or "No pending migrations"); errors `vercel logs --environment production --since 15m --query 'level:error'`; `vercel rollback` restores the previous production deployment but doesn't undo migrations.

## Rules

- **No AI attribution** in commits, PR titles, PR descriptions or comments. No "Generated with Claude Code", no "Co-Authored-By: Claude".
- Branch from `dev` with the Linear branch name; PR into `dev` with `Fixes BAR-x`. Never push to `dev` or `main` directly: `dev` takes PRs, and `main` deploys to production.
- Every route that changes a show calls `assertCanManage` (`src/server/auth/manage.ts`) before touching the database.
- Never send `Session.password` to the client: use `omit` or an explicit `select`.
- Schema changes: create migrations with `pnpm db:migrate:dev` against a throwaway Neon branch (never the shared `dev` branch), never use `db push`, and never edit a merged migration.
- Local dev and Preview use the Neon `dev` branch; only Production uses `main`. Never point local tools at production. Test risky or destructive changes on a throwaway Neon branch and delete it afterwards.
- New env vars go in `src/env.js` and `.env.example` (no real values).
