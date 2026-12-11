/**
 * Loaded into a local production server for the load test (`node --import`, see
 * load-test-server.ts), never into a deployment: it answers `GET /__load-test/cpu` with the CPU
 * time the server process has used so far, in microseconds, so the load test can tell what a show
 * and each kind of request cost the server. Every other request goes to the app as usual.
 *
 * With `LOAD_TEST_PROFILE` set to a file, it also records a CPU profile from the start, and
 * `GET /__load-test/profile` writes it there (open it in Chrome's DevTools, or sum it up with
 * `node scripts/cpu-profile.ts`), to see where that time goes.
 */
import { writeFileSync } from "node:fs";
import http from "node:http";
import { Session } from "node:inspector/promises";

const CPU_PATH = "/__load-test/cpu";
const PROFILE_PATH = "/__load-test/profile";
const profileFile = process.env.LOAD_TEST_PROFILE;

const profiler = profileFile ? new Session() : undefined;
if (profiler) {
  profiler.connect();
  await profiler.post("Profiler.enable");
  // Every 0.5 ms rather than 1 ms: requests take a few milliseconds each
  await profiler.post("Profiler.setSamplingInterval", { interval: 500 });
  await profiler.post("Profiler.start");
}

// Called with the server as `this`, below
// eslint-disable-next-line @typescript-eslint/unbound-method
const emit = http.Server.prototype.emit;

http.Server.prototype.emit = function (
  this: http.Server,
  event: string | symbol,
  ...args: unknown[]
) {
  if (event === "request") {
    const [req, res] = args as [http.IncomingMessage, http.ServerResponse];
    if (req.url === PROFILE_PATH && profiler && profileFile) {
      // Once: the profiler stops here
      profiler.post("Profiler.stop").then(
        ({ profile }) => {
          writeFileSync(profileFile, JSON.stringify(profile));
          res.writeHead(200).end(`Wrote ${profileFile}\n`);
        },
        (error: unknown) =>
          res
            .writeHead(500)
            .end(`Couldn't write the profile: ${String(error)}\n`),
      );
      return true;
    }
    if (req.url === CPU_PATH) {
      const { user, system } = process.cpuUsage();
      res
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify({ micros: user + system }));
      return true;
    }
  }
  return emit.call(this, event, ...args);
} as typeof emit;
