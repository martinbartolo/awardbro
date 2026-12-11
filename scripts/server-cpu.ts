/**
 * Loaded into a local production server for the load test (`node --import`, see
 * load-test-server.ts), never into a deployment: it answers `GET /__load-test/cpu` with the CPU
 * time the server process has used so far, in microseconds, so the load test can tell what a show
 * and each kind of request cost the server. Every other request goes to the app as usual.
 */
import http from "node:http";

const CPU_PATH = "/__load-test/cpu";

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
