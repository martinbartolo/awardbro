/**
 * Runs a production build of the app on this machine for the load test, against the local test
 * database, with the CPU meter loaded (server-cpu.ts), so a simulated show reports what it cost
 * the server:
 *
 *   pnpm db:test:start
 *   TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/awardbro_test" node scripts/load-test-server.ts [--port 3300] [--no-build]
 *   node scripts/load-test.ts http://localhost:3300 …   # in another terminal
 *
 * It applies the migrations, builds (which replaces `.next`, so stop a local `pnpm start` first, or
 * use --no-build to reuse the last build) and starts the server until you stop it. Like the end-to-end
 * tests, it only uses a database whose name ends in `_test`, through the standard `pg` driver.
 */
import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { testDatabaseUrl } from "../src/test/integration/database-url.ts";

const { values } = parseArgs({
  options: {
    port: { type: "string", default: "3300" },
    "no-build": { type: "boolean", default: false },
  },
});

// As for the tests: only a database whose name ends in _test, never a real one
let url: string;
try {
  url = testDatabaseUrl();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const env = {
  ...process.env,
  // These win over .env.local, so the app never touches the dev database
  DATABASE_URL: url,
  DATABASE_DIRECT_URL: url,
  DATABASE_DRIVER: "pg",
  AUTH_SECRET: "load-test-secret-that-is-at-least-32-characters",
};

/** The repository, whichever folder this runs from */
const root = join(import.meta.dirname, "..");

const run = (command: string) => {
  const { status } = spawnSync(command, {
    stdio: "inherit",
    shell: true,
    env,
    cwd: root,
  });
  if (status !== 0) process.exit(status ?? 1);
};

run("pnpm exec prisma migrate deploy");
if (!values["no-build"]) run("pnpm build");

// `next start` straight from Node, so the CPU meter is loaded into the server's process only
const server = spawn(
  process.execPath,
  [
    "--import",
    pathToFileURL(join(root, "scripts/server-cpu.ts")).href,
    join(root, "node_modules/next/dist/bin/next"),
    "start",
    "--port",
    values.port,
  ],
  { stdio: "inherit", env, cwd: root },
);
// A server stopped by a signal (Ctrl+C, out of memory) didn't end well either
server.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
