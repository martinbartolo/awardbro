# Development

How to work on AwardBro day to day. For how the app works, see [architecture.md](architecture.md).

## Setup

Requirements: Node 26 (matches Vercel), pnpm 12 (pinned in `packageManager`; pnpm switches to it automatically), and access to the Vercel project `bartolo/awardbro` and the Neon project `awardbro` (`fancy-glitter-44565313`).

```bash
pnpm install
vercel link --project awardbro   # once
vercel env pull .env.local       # Development values: the Neon `dev` branch and a dev AUTH_SECRET
pnpm dev
```

Local development uses the Neon `dev` branch, never production. Don't keep production credentials in `.env` or `.env.local`.

## Commands

| Command                             | Does                                                                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Dev server (Turbopack)                                                                                                                              |
| `pnpm check`                        | Next types, ESLint and TypeScript. Run before every commit. Needs `.env.local` (`vercel env pull`) or `SKIP_ENV_VALIDATION=1`.                      |
| `pnpm test`                         | Unit tests (Vitest). `pnpm test:watch` while developing.                                                                                            |
| `pnpm test:integration`             | Integration tests: the tRPC API against a real Postgres database. Needs `TEST_DATABASE_URL`, see below.                                             |
| `pnpm test:e2e`                     | End-to-end tests: whole shows in a browser (Playwright), against a production build. Needs `TEST_DATABASE_URL`, see below.                          |
| `pnpm build`                        | Production build. Run before opening a PR.                                                                                                          |
| `pnpm format:write`                 | Prettier                                                                                                                                            |
| `pnpm icons`                        | Redraw the site's icons (browser tab, Apple home screen and web manifest) from `scripts/icons.ts`. Run it after changing the shapes or the colours. |
| `pnpm db:migrate:dev --name <name>` | Create a migration (run against a throwaway branch, see below)                                                                                      |
| `pnpm db:studio`                    | Browse the `dev` database                                                                                                                           |
| `pnpm db:test:start` / `stop`       | Start or stop the local test database for the integration and end-to-end tests (see "Integration tests")                                            |

## Workflow

### Planning

All work lives in the Linear project **AwardBro** (team `BAR`).

- **Backlog:** anything not yet committed to.
- **Todo:** the next 3–5 unblocked issues.
- **In Progress:** has a branch.
- **Done:** merged into `dev`. Linear closes the issue automatically from `Fixes BAR-x`.

When you find something else to fix while on an issue, fix it in the same PR if it's small and in or next to the code being changed, even if it was there before, as its own commit listed in the PR. File a new Backlog issue only for separate work: another part of the app, a schema change, a large refactor, or something that waits on something else.

Only mention an issue ID in a PR that actually works on that issue: Linear links every ID it sees and moves it to In Progress.

### Making a change

The fast checks run all the time; the slow ones run once, on the finished code. In Claude Code, `/bar BAR-x` goes through these steps, and `/file-issue` files a new issue with every field filled in: they are user-level skills (`~/.claude/skills`, from the dotfiles) that read this repo's values from the Workflow section of `CLAUDE.md`.

1. **Branch** from `dev` with the branch name Linear generates (e.g. `martin9oh9/bar-5-…`) and move the issue to In Progress.
2. **Build it in logical steps, committing each one as it's done.** Write tests for anything that has logic. Before each commit, run `pnpm check` and `pnpm test` (seconds). Each commit builds and makes sense on its own (e.g. "add missing migration step", "catch up schema drift", "document migration rules"). Don't leave the split for the end.
3. **Review the finished diff.** When the change is more than docs or config:
   1. Run **`/simplify`** and apply what's worth keeping.
   2. Run an **uncapped code review** (`/code-review high --max-findings all`). Fix the real findings; for each one you skip, give the reason in the PR.
   3. Run **`/security-review`** if the change touches auth, cookies, user input, or database queries.

   Commit the fixes as you make them, into the commit they belong to when it's clearer (`git commit --fixup`, then `git rebase --autosquash`).

4. **Run the slow checks once, on the final code:** `pnpm build`, then `pnpm test:integration` when the API or the schema changed, then `pnpm test:e2e` when pages or components changed. Both suites run against a local Postgres (see "Integration tests") and take a minute or two.
   - Don't change any files while they run: they read the code as they go.
   - If a suite fails, fix the code and run that suite again. If it fails twice for a reason outside the code (the database, the network, a timeout), stop and find the cause rather than running it a third time.
5. **Open a PR into `dev`** with `Fixes BAR-x`, a summary, how it was tested, and the review outcomes.
6. **Wait for the checks:** CI (lint, types, format, unit tests, migration replay, integration tests and end-to-end tests, each run only when what it covers changed) and the Vercel preview. Both are required.
7. **Check UI changes in a browser** on the Vercel preview, at phone size for voter screens.
8. **Rebase-merge** into `dev`, so each commit lands as it is. The branch is deleted automatically.

Commits and PRs never include AI attribution lines ("Generated with Claude Code", "Co-Authored-By: Claude", or similar).

### Releasing (`dev` → `main`)

Release when a useful set of changes is on `dev` and its preview has been checked. Avoid releasing right before a live show. In Claude Code, `/release` goes through these steps, with the values in the Workflow section of `CLAUDE.md`.

1. **Check `dev`'s preview end to end** with the release check, `node scripts/release-check.ts https://awardbro-git-dev-bartolo.vercel.app`. A host, a co-host, voters and a stranger, each with their own cookies, go through a whole show through the pages and the API: each category type, voting, closing, revealing and the finale, the password, editing and the running order, live events, templates, link previews, the icons and what search engines get. It creates its test shows and deletes them, and every check must pass. Then look at what it can't see (how pages look, the reveal, a phone's layout) in a browser at phone size. Add checks to it with every change hosts or voters can see.
2. **Open a release PR** from `dev` into `main`, titled `Release YYYY-MM-DD`. The description lists the Linear issues included and anything hosts will notice.
3. **Check the PR:** CI is green, and if migrations are included, read them once more. They run against production during the build.
4. **Merge with a merge commit** (not rebase), so `dev` and `main` share history.
5. **After the deploy:**
   - the Vercel build log shows migrations applied (or "No pending migrations")
   - the release check passes on production: `node scripts/release-check.ts https://www.awardbro.com`
   - `vercel logs` shows no new errors for about 10 minutes
6. **If something is wrong:** `vercel rollback` restores the previous production deployment straight away. Then fix forward on `dev`.

   Rollback does **not** undo database migrations. That's why migrations must be backwards compatible: add columns and tables first, and only remove old ones in a later release.

### Repository settings

- Squash merges are disabled, so a PR's commits land on `dev` as they are.
- Branch protection on `dev` and `main` applies to admins too, so nobody can push to them directly or merge past failing checks. It requires two checks: **All checks** (CI) and **Vercel**. CI's first job finds which parts of the repository a PR changed, and each job runs only when it can be affected: lint, types, format and unit tests on any code, config or the schema; migrations and integration tests on the schema and the API (`prisma/`, `src/server`, `src/lib`, `src/test`); end-to-end tests on anything the app is built from. A docs-only PR runs none of them. A change to the workflow, `package.json`, the lockfile or `tsconfig.json` runs them all. "All checks" passes only when every job whose part changed passed, and fails if the changes job gives no clear answer, so it's the only CI check to require. Add a new job to its `needs` and to its list of jobs, and its paths to the filters in `.github/workflows/ci.yml`.
- Dependabot opens grouped dependency PRs against `dev` once a month.
- pnpm refuses package versions published less than a day ago (`minimumReleaseAge`, its default since pnpm 11), to keep a freshly compromised release out. Dependabot waits a day before proposing a version, to match. If an install fails on it, wait, or use the previous release.

## Database

- **Schema changes** go through migrations: edit `prisma/schema.prisma`, then create the migration with `pnpm db:migrate:dev --name <name>` **against a throwaway Neon branch** (see below). Never run it against the shared `dev` branch: if another PR's preview has added migrations there, Prisma offers to reset the database, which would wipe it for everyone.
- Never use `prisma db push`. It changes the database without recording a migration, which is how the history drifted before (fixed in BAR-6).
- **Migrations must replay on an empty database**, and a merged migration is never edited; add a new one instead.
- `pnpm db:migrate` runs `prisma migrate deploy`, which only applies pending migrations. Vercel builds do this automatically.
- **Migrations** run automatically during every Vercel build (`prisma migrate deploy` in `vercel.json`). A PR's preview build applies its migrations to the `dev` branch; merging to `main` applies them to production.
- **The `dev` branch** is shared by local development and all previews. To start fresh from a copy of production:

  ```bash
  neonctl branches reset dev --parent
  ```

- **Testing something risky or destructive:** use a throwaway branch instead, then delete it.

  ```bash
  neonctl branches create --name test-bar-123
  neonctl connection-string test-bar-123 --pooled   # → DATABASE_URL
  neonctl connection-string test-bar-123            # → DATABASE_DIRECT_URL
  # run the app or tests with those values, then:
  neonctl branches delete test-bar-123
  ```

## Integration tests

`pnpm test:integration` calls the tRPC router through a server-side caller against a real Postgres database (`src/**/*.integration.test.ts`). It applies the migrations to that database, then empties every table before each test. CI runs it against its own Postgres service whenever the schema or the API changes (see "Repository settings").

To protect real data, the tests only run against a database whose name ends in `_test`, given by `TEST_DATABASE_URL` in the shell (it isn't read from `.env.local`). `dev` and production are both called `neondb`, so they are refused.

**Locally, use a Postgres on your own machine**, as CI does: a full integration run takes about a minute, and the end-to-end tests under one. `pnpm db:test:start` starts a test database server only for this (`scripts/test-db.ts`): its data is in `~/.awardbro/test-postgres`, it listens on localhost port 5433 only, and nothing of it runs until you start it or after a restart. The first start creates it and its `awardbro_test` database.

Once, install Postgres's programs (the server they come with isn't used, so it needn't run):

```bash
winget install PostgreSQL.PostgreSQL.16    # Windows (needs admin); or brew install postgresql@16 on a Mac
# Windows: stop its service from starting with the computer (in an admin PowerShell)
Stop-Service postgresql-x64-16; Set-Service postgresql-x64-16 -StartupType Disabled
```

Then, for each run:

```bash
pnpm db:test:start     # under a second; prints the TEST_DATABASE_URL below
export TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/awardbro_test"   # PowerShell: $env:TEST_DATABASE_URL = "…"
pnpm test:integration
pnpm test:e2e
pnpm db:test:stop      # when you're done
```

The script finds the programs where the Windows installer, Homebrew or Debian and Ubuntu put them, or on the `PATH`, or in `PG_BIN` if set. It uses the Postgres version the data was created with; if that one is uninstalled, delete `~/.awardbro/test-postgres` and start again. Its password is a fixed test value, as in CI.

A throwaway Neon branch also works, but avoid it for these suites: every query is a round trip to Frankfurt, so a full run takes 10 minutes or more, and a branch can drop connections partway through, which fails tests that have nothing wrong with them.

```bash
neonctl branches create --name test-bar-123 --parent dev
neonctl databases create --branch test-bar-123 --name awardbro_test
TEST_DATABASE_URL="$(neonctl connection-string test-bar-123 --database-name awardbro_test)" pnpm test:integration
neonctl branches delete test-bar-123
```

The app's client uses Neon's serverless driver, which can't reach a plain Postgres server, so the tests swap in the standard `pg` driver (`src/test/integration/db.ts`). The router code and its queries are the same.

## End-to-end tests

`pnpm test:e2e` runs whole shows in Chromium with Playwright (`e2e/*.spec.ts`): a host sets up a category of each type, guests vote on phone-sized pages (changing a vote and a ranking), and the big screen shows each result and the presentation options as the host reveals them. Other tests check the manage page's password. Every person gets a browser of their own, so they share no cookies. CI runs them whenever anything the app is built from changes (see "Repository settings").

The tests build the app (`pnpm build && pnpm start`, on port 3200 or `E2E_PORT`; the build replaces `.next`, so stop a local `pnpm start` first; a `pnpm dev` keeps running, as it works in `.next/dev`) and point it at `TEST_DATABASE_URL`, the same `_test` database as the integration tests, after applying the migrations. Every test creates its own show, so they don't empty the database and can run side by side. Don't run them at the same time as the integration tests on one database. The app uses the standard `pg` driver for it (`DATABASE_DRIVER=pg`, see `src/server/db.ts`), which works against Neon too. Pictures in image categories come from `https://pictures.e2e.test`, which the tests answer themselves.

Once, after `pnpm install`: `pnpm exec playwright install chromium`. Then, with a database as in "Integration tests":

```bash
TEST_DATABASE_URL="…/awardbro_test" pnpm test:e2e
pnpm exec playwright show-report   # after a failure: steps, screenshots and traces
```

A run takes under a minute against the local test database, most of it the build. In CI, a failed run uploads the report as the `playwright-report` artifact.

Two suites check the design itself:

- `accessibility.spec.ts` scans every page in both themes with axe (WCAG 2.2 A and AA) and fails on any serious or critical violation; minor and moderate ones are printed.
- `screenshots.spec.ts` compares the big screen (before the reveal, after it, winner only, counts hidden) and a voter's phone with reference pictures in `e2e/screenshots/`, from shows written straight into the database with fixed ids (`fixed-show.ts`), so they match on every run. Fonts render differently on each system, so they run on Linux only, as in CI. After a change to how these screens look, take the new pictures from CI: a failed run uploads them in the `playwright-report` artifact (`test-results/`, the `-actual.png` files); check them and copy them over the ones in `e2e/screenshots/`, named as there. A missing reference is written by the first run, which fails, and is in the artifact too.

Locate elements the way people find them (roles, labels and visible text, through the helpers in `e2e/show.ts`), not by class names, so the tests keep working through a redesign. If a test can't find something by its role or label, give the element one: that helps screen reader users too.

## Page speed

`scripts/lighthouse.ts` runs Lighthouse on the pages in the site's sitemap (the homepage and the create page) as a phone sees them, three times each, and prints the median scores and Core Web Vitals. It fails unless each page scores at least 90 for performance and 100 for accessibility, best practices and SEO. Run it after a change to those pages, against a production build (never `pnpm dev`, which is far slower) or production itself:

```bash
pnpm build && pnpm start --port 3301
node scripts/lighthouse.ts http://localhost:3301 [--runs 5]
node scripts/lighthouse.ts https://www.awardbro.com
```

It isn't in CI: scores vary with the machine, so a shared runner would fail at random. It downloads Lighthouse 13 the first time (`pnpm dlx`).

Lighthouse lists the next page's code as unused: each page's links fetch it once the page has loaded, so the click is instant. Inlining the CSS (`experimental.inlineCss`) made both pages slower, so it stays a file the browser caches. The first run's results are in BAR-42.

## Load test

`scripts/load-test.ts` runs a simulated live show: a host on the run view and the manage page, a big screen and a room of voters' phones (300 by default). The voters join over 15 seconds, then vote in a burst of 10 seconds when the host opens each category, normal ones (some change their vote) and rankings in turn (`--categories`, 2 by default). The host then closes and reveals it, talking a few seconds between steps (`--talk`). Each simulated page fetches what the real one does when it loads, when its stream opens, on each event and when a new category appears, in one request where the tRPC client batches them. The script reports:

- how many requests each kind of page made during the show, and why: each one is a function call on Vercel, which is most of what a show costs
- each request's time and failures
- how fast each host action reached every page
- whether the big screen showed every vote, and how soon after the last one
- with `LOAD_TEST_DATABASE_URL`, the database connections the show used, including the instances listening for events (their connections are named `awardbro-events`)
- against a local server (below), the server's CPU time for the show, per voter, and for each kind of request on its own

**To measure what a show costs, run it locally,** against a production build on this machine and the local test database (see "Integration tests"). `scripts/load-test-server.ts` applies the migrations, builds and starts the app on port 3300 with a CPU meter (`scripts/server-cpu.ts`, loaded only there, never in a deployment). The build replaces `.next`, so stop a local `pnpm start` first (a `pnpm dev` keeps running), or pass `--no-build` to reuse the last build. Local CPU times are lower than Vercel's, and they're the app's alone (the database's own work isn't counted, as on Vercel), but they show which requests cost the most and what a change saves. Run long enough for streams to reconnect (they end after 220–280 s), as a real show does:

```bash
pnpm db:test:start
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/awardbro_test" node scripts/load-test-server.ts
node scripts/load-test.ts http://localhost:3300 --voters 50 --join 15 --burst 20 --categories 8 --talk 20   # in another terminal, about 13 minutes
pnpm db:test:stop      # when you're done, after stopping the server (Ctrl+C)
```

**To see where that CPU time goes,** start the server with `LOAD_TEST_PROFILE` set to a file: it records a CPU profile from the start, and `curl http://localhost:3300/__load-test/profile` writes it there once the show is over. `node scripts/cpu-profile.ts <file>` sums it up by package and by function (the time spent in each, and in everything it called); Chrome's DevTools open it too (Performance, load profile). The first profile, and what it led to, are in BAR-81.

**To test how a deployment holds up,** run it against a preview, never production: it creates a show (deleted at the end, even if the script fails) and makes hundreds of votes. It asks `vercel inspect` whether the URL is a preview and refuses anything else, so it needs the Vercel CLI logged in and the project linked. Previews share the `dev` database, so tell anyone using it first. A large run uses a lot of Vercel's monthly allowance (300 phones used about 50 minutes of Active CPU, nearly a quarter of Hobby's), so measure costs locally instead.

```bash
node scripts/load-test.ts https://awardbro-<id>-bartolo.vercel.app [--voters 300] [--join 15] [--burst 10]
LOAD_TEST_DATABASE_URL="<the dev branch's direct URL>" node scripts/load-test.ts …
```

The results of the first run, before the first live show, are in BAR-20; what a show costs, and what each change saved, in BAR-77.

## Environments

| Environment | Trigger                           | Database           |
| ----------- | --------------------------------- | ------------------ |
| Production  | Push to `main`                    | Neon `main` branch |
| Preview     | Any other branch / PR             | Neon `dev` branch  |
| Development | `pnpm dev` with `vercel env pull` | Neon `dev` branch  |

Functions run in Frankfurt (`fra1`, set in `vercel.json`), next to the Neon database in `aws-eu-central-1`. Node is pinned to 26 (`.node-version` and `engines`), matching Vercel. Dependabot skips major updates of `@types/node`; raise them together with the runtime.

Each environment has its own `DATABASE_URL`, `DATABASE_DIRECT_URL` and `AUTH_SECRET`. Env vars are managed with `vercel env`. Add new variables to `src/env.js` and `.env.example` too (never with real values).
