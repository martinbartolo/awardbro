# AwardBro

Award show app: hosts build a show, voters vote from their phones, results are revealed on a big screen. Next.js 16 + tRPC + Prisma on Vercel and Neon.

Read what a task needs before changing code:

- How it works: `docs/architecture.md`. Data model, category types and scoring, running a show, the big screen, the vote page, identity and access, live updates, environment variables.
- How to work on it: `docs/development.md`. Setup, commands, workflow, database, integration and end-to-end tests, page speed, load test, environments.

## Commands

- `pnpm check` (types + lint) and `pnpm test` before every commit (seconds); commit each logical step as it's done.
- The slow checks run once per change, after the reviews, on the final code: `pnpm build`, then `pnpm test:integration` when changing the API or the schema, and `pnpm test:e2e` when changing pages or components (`src/app`). Both run against the local test database: `pnpm db:test:start`, then `TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/awardbro_test"`, and `pnpm db:test:stop` afterwards so nothing keeps running (see "Integration tests" in `docs/development.md`). Not a Neon branch. CI runs them too.
- Don't change files while a test run is reading them. If a suite fails twice for a reason outside the code (database, network, timeout), stop, find the cause and tell the user, rather than running it again.
- Prisma has no global install: use `pnpm exec prisma …`.

## Workflow for every change

- Every change: `/bar BAR-x`. It carries out "Making a change" in `docs/development.md`, from the branch to the merged PR, including `/simplify`, the uncapped review, `/security-review` when relevant, logical commits and rebase-merging. No issue yet: `/file-issue` first.
- Releasing `dev` to `main`: `/release`. It runs the release check (`scripts/release-check.ts`) before and after.

## Rules

- **No AI attribution** in commits, PR titles, PR descriptions or comments. No "Generated with Claude Code", no "Co-Authored-By: Claude".
- Branch from `dev` with the Linear branch name; PR into `dev` with `Fixes BAR-x`. Never push to `dev` or `main` directly: `dev` takes PRs, and `main` deploys to production.
- Every route that changes a show calls `assertCanManage` (`src/server/auth/manage.ts`) before touching the database.
- Never send `Session.password` to the client: use `omit` or an explicit `select`.
- Schema changes: create migrations with `pnpm db:migrate:dev` against a throwaway Neon branch (never the shared `dev` branch), never use `db push`, and never edit a merged migration.
- Local dev and Preview use the Neon `dev` branch; only Production uses `main`. Never point local tools at production. Test risky or destructive changes on a throwaway Neon branch and delete it afterwards.
- New env vars go in `src/env.js` and `.env.example` (no real values).
