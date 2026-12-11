/* eslint-disable no-console -- a command-line report */
/**
 * Sums up a CPU profile of the server (from the load test, see server-cpu.ts): where its CPU time
 * went, by package and by function. "Self" is time spent in the code itself; "within" is time
 * spent in it or anything it called, so a package's "within" shows what using it costs.
 *
 *   node scripts/cpu-profile.ts <file.cpuprofile> [--top 25]
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

type CallFrame = { functionName: string; url: string; lineNumber: number };
type ProfileNode = { id: number; callFrame: CallFrame; children?: number[] };
type Profile = {
  nodes: ProfileNode[];
  samples: number[];
  timeDeltas: number[];
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { top: { type: "string", default: "25" } },
});
const file = positionals[0];
if (!file) {
  console.error(
    "Usage: node scripts/cpu-profile.ts <file.cpuprofile> [--top 25]",
  );
  process.exit(1);
}
const top = Number(values.top);
if (!Number.isInteger(top) || top < 1) {
  console.error("--top takes a whole number of rows, such as 25");
  process.exit(1);
}
const profile = JSON.parse(readFileSync(file, "utf8")) as Profile;

/** Where a frame's code comes from: a package, the app, Node itself, or the engine */
const packageOf = ({ url, functionName }: CallFrame) => {
  if (!url) {
    // (garbage collector), (program), (idle) and native code
    return functionName.startsWith("(") ? functionName : "(native)";
  }
  if (url.startsWith("node:")) return "node";
  const path = url.replaceAll("\\", "/");
  const modules = path.lastIndexOf("node_modules/");
  if (modules >= 0) {
    const [scope, name, ...rest] = path.slice(modules + 13).split("/");
    const pkg = scope?.startsWith("@") ? `${scope}/${name}` : scope!;
    // Next.js is most of the server: split it by what it does
    if (pkg === "next") {
      const area = rest[0] === "compiled" ? rest[1] : rest[0];
      return `next/${area ?? ""}`;
    }
    return pkg;
  }
  if (path.includes("/.next/server/")) {
    // The app's own build: its chunks bundle the app and some packages
    return ".next/server";
  }
  return path.split("/").slice(-2).join("/");
};

/** Each node's package and function name (null for an unnamed one), worked out once */
const frames = new Map(
  profile.nodes.map(({ id, callFrame }) => {
    const pkg = packageOf(callFrame);
    const name = `${callFrame.functionName || "(anonymous)"}  ${pkg}:${callFrame.lineNumber + 1}`;
    return [
      id,
      {
        pkg,
        name,
        named: callFrame.functionName ? name : null,
        idle: callFrame.functionName === "(idle)",
      },
    ];
  }),
);
const parent = new Map<number, number>();
for (const node of profile.nodes) {
  for (const child of node.children ?? []) parent.set(child, node.id);
}

const self = new Map<string, number>();
const functions = new Map<string, number>();
const within = new Map<string, number>();
const withinFunction = new Map<string, number>();
let total = 0;
let idle = 0;
profile.samples.forEach((id, i) => {
  // Each delta is the time since the previous sample, so a sample lasted until the next one (as
  // DevTools counts it)
  const micros = profile.timeDeltas[i + 1] ?? 0;
  const frame = frames.get(id)!;
  if (frame.idle) {
    idle += micros;
    return;
  }
  total += micros;
  self.set(frame.pkg, (self.get(frame.pkg) ?? 0) + micros);
  functions.set(frame.name, (functions.get(frame.name) ?? 0) + micros);
  // Each package and function once per sample, however deep it is in the stack
  const seen = new Set<string>();
  const seenFunctions = new Set<string>();
  for (let at: number | undefined = id; at !== undefined; at = parent.get(at)) {
    const { pkg, named } = frames.get(at)!;
    seen.add(pkg);
    if (named) seenFunctions.add(named);
  }
  for (const p of seen) within.set(p, (within.get(p) ?? 0) + micros);
  for (const f of seenFunctions) {
    withinFunction.set(f, (withinFunction.get(f) ?? 0) + micros);
  }
});

const ms = (micros: number) => (micros / 1000).toFixed(0);
const share = (micros: number) => `${((micros / total) * 100).toFixed(1)}%`;
const table = (rows: Map<string, number>) =>
  Object.fromEntries(
    [...rows]
      .sort((a, b) => b[1] - a[1])
      .slice(0, top)
      .map(([name, micros]) => [
        name,
        { ms: ms(micros), share: share(micros) },
      ]),
  );

console.log(`Busy ${ms(total)} ms, idle ${ms(idle)} ms\n`);
console.log("Self time by package");
console.table(table(self));
console.log("Time within each package (it or anything it called)");
console.table(table(within));
console.log("Self time by function");
console.table(table(functions));
console.log("Time within each named function (it or anything it called)");
console.table(table(withinFunction));
