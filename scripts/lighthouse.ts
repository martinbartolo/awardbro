/* eslint-disable no-console -- a command-line tool */
/**
 * Lighthouse on the pages in the site's sitemap, as a phone sees them, with the median of a few
 * runs each. How to run it: "Page speed" in docs/development.md.
 *
 *   node scripts/lighthouse.ts [origin, default http://localhost:3000] [--runs 3]
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

/** Each Lighthouse category it runs, and the lowest score that passes */
const MINIMUM: Record<string, number> = {
  performance: 90,
  accessibility: 100,
  "best-practices": 100,
  seo: 100,
};

type Report = {
  runtimeError?: { message: string };
  categories: Record<string, { score: number | null }>;
  audits: Record<string, { numericValue?: number }>;
};

/** A problem to report in one line, without a stack trace */
class Failure extends Error {}

/**
 * Addresses go into a shell command (pnpm is a .cmd file on Windows, which needs one), so only
 * plain ones are let through: letters, digits, `.`, `-`, `_` and `/`, and a port.
 */
const PLAIN_URL = /^https?:\/\/[\w.-]+(:\d+)?\/[\w./-]*$/;
function plain(url: string): string {
  if (!PLAIN_URL.test(url)) throw new Failure(`Not a plain address: ${url}`);
  return url;
}

/** The sitemap's pages, on the origin being tested (the sitemap names the canonical host) */
async function pages(origin: string): Promise<string[]> {
  const response = await fetch(new URL("/sitemap.xml", origin)).catch(
    () => undefined,
  );
  if (!response?.ok) {
    throw new Failure(`No sitemap at ${origin}. Is the site running there?`);
  }
  const xml = await response.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => {
    const url = new URL(new URL(loc!).pathname, origin);
    // A path such as //elsewhere/ would leave the site being tested
    if (url.origin !== origin) throw new Failure(`Not on ${origin}: ${loc}`);
    return plain(url.href);
  });
  if (urls.length === 0) throw new Failure(`No pages in ${origin}/sitemap.xml`);
  return urls;
}

/** The middle value, or the mean of the two middle ones */
function median(numbers: number[]): number {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function lighthouse(url: string, output: string): Report {
  const command = [
    "pnpm --silent dlx lighthouse@13",
    url,
    "--quiet",
    '--chrome-flags="--headless=new"',
    `--only-categories=${Object.keys(MINIMUM).join(",")}`,
    "--output=json",
    `--output-path="${output}"`,
  ].join(" ");
  const result = spawnSync(command, {
    shell: true,
    stdio: ["ignore", "ignore", "inherit"],
  });
  if (result.status !== 0) throw new Failure(`Lighthouse failed on ${url}.`);
  const report = JSON.parse(readFileSync(output, "utf8")) as Report;
  if (report.runtimeError) {
    throw new Failure(
      `Lighthouse couldn't measure ${url}: ${report.runtimeError.message}`,
    );
  }
  return report;
}

/** Runs Lighthouse on every page and prints the medians; true if every page meets the targets */
async function measure(origin: string, runs: number, folder: string) {
  let passed = true;
  for (const [page, url] of (await pages(origin)).entries()) {
    const reports = Array.from({ length: runs }, (_, run) =>
      lighthouse(url, join(folder, `${page}-${run}.json`)),
    );
    const metric = (audit: string) =>
      median(reports.map(r => r.audits[audit]?.numericValue ?? NaN));

    const scores: string[] = [];
    for (const [category, minimum] of Object.entries(MINIMUM)) {
      const score = median(
        reports.map(r =>
          Math.round((r.categories[category]?.score ?? 0) * 100),
        ),
      );
      const low = score < minimum;
      if (low) passed = false;
      scores.push(`${category} ${score}${low ? ` (below ${minimum})` : ""}`);
    }
    console.log(`${url}  (median of ${runs})`);
    console.log(`  ${scores.join(", ")}`);
    console.log(
      `  LCP ${(metric("largest-contentful-paint") / 1000).toFixed(1)} s,` +
        ` FCP ${(metric("first-contentful-paint") / 1000).toFixed(1)} s,` +
        ` TBT ${Math.round(metric("total-blocking-time"))} ms,` +
        ` CLS ${metric("cumulative-layout-shift").toFixed(2)}`,
    );
  }
  return passed;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { runs: { type: "string", default: "3" } },
});
const runs = Number(values.runs);
const folder = mkdtempSync(join(tmpdir(), "awardbro-lighthouse-"));
try {
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Failure("--runs takes a whole number, such as --runs 5");
  }
  const origin = new URL(positionals[0] ?? "http://localhost:3000").origin;
  plain(`${origin}/`);
  if (!(await measure(origin, runs, folder))) {
    throw new Failure("A page is below the targets.");
  }
} catch (error) {
  if (!(error instanceof Failure)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(folder, { recursive: true, force: true });
}
