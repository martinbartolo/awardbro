import "server-only";

import SuperJSON from "superjson";

import { type EventHub } from "~/server/event-hub";
import { type PageEvent } from "~/server/events";

/**
 * How long one stream stays open. Vercel ends a function after its maximum duration (300 s on
 * Hobby, the route's `maxDuration`). Ending the stream first closes it cleanly, rather than as a
 * timeout, and `EventSource` connects again by itself. Each stream takes up to a minute less, at
 * random, so pages that connected together don't all connect again together.
 */
const STREAM_MS = 280_000;
const STREAM_JITTER_MS = 60_000;
/**
 * A `ping` event this often keeps proxies from closing a quiet stream, and tells the page its
 * stream is alive (`SILENT_MS` in show-events.ts)
 */
const HEARTBEAT_MS = 20_000;
/**
 * How soon `EventSource` connects again after the stream ends: 1–2 s, at random, so pages whose
 * streams ended together (when the hub loses the database) don't all connect again together
 */
const retryMs = () => 1_000 + Math.round(Math.random() * 1_000);

/** Events queued for a page that isn't reading them, before its stream is ended */
const MAX_QUEUED = 100;

const encoder = new TextEncoder();
const PING = encoder.encode("event: ping\ndata: {}\n\n");

/** One Server-Sent Event, with its data as JSON */
const encodeEvent = (type: string, data: unknown) =>
  encoder.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);

/**
 * A live event as a Server-Sent Event. The show a phone gets is in SuperJSON, as the API sends it,
 * so the page holds exactly what a fetch would give it. The hub gives every page the same event
 * object, so it's encoded once however many pages get it.
 */
const encoded = new WeakMap<PageEvent, Uint8Array>();
const encodePageEvent = (event: PageEvent) => {
  let bytes = encoded.get(event);
  if (!bytes) {
    const { type, ...data } = event;
    bytes = encodeEvent(
      type,
      "show" in data ? { ...data, show: SuperJSON.serialize(data.show) } : data,
    );
    encoded.set(event, bytes);
  }
  return bytes;
};

/**
 * A show's live events as Server-Sent Events: `event: show` or `event: votes`, with the rest of
 * the event as JSON data (see events.ts). The response starts once the hub is listening. With
 * `withShow` (voters' phones), a `show` event's data has what the phone shows, as `show`.
 *
 * The first event is `event: version`, with the show's version (`{"version":4}`) read once the
 * hub is listening: a page that holds that version is up to date, and any later change comes as
 * an event. Events that arrive while it's being read follow it. If it can't be read, it's
 * `{"version":null}`, and the page fetches everything.
 */
export async function streamShowEvents({
  hub,
  sessionId,
  signal,
  votes = true,
  withShow = false,
  version,
  streamMs = STREAM_MS - Math.random() * STREAM_JITTER_MS,
  heartbeatMs = HEARTBEAT_MS,
}: {
  hub: EventHub;
  sessionId: string;
  /** Aborts when the page goes away */
  signal: AbortSignal;
  /** Whether to send `votes` events: pages that show no live counts (voters' phones) don't need them */
  votes?: boolean;
  /** Whether `show` events carry what a voter's phone shows */
  withShow?: boolean;
  /** Reads the show's version, or undefined if it can't */
  version: () => Promise<number | undefined>;
  streamMs?: number;
  heartbeatMs?: number;
}) {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  // Set by `end`, which the page or the hub can call at any time
  let ended = false as boolean;
  let unsubscribe: (() => void) | undefined = undefined;
  let stop: ReturnType<typeof setTimeout> | undefined;
  let ping: ReturnType<typeof setInterval> | undefined;

  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(stop);
    clearInterval(ping);
    unsubscribe?.();
    try {
      controller.close();
    } catch {
      // Already closed by the page going away
    }
  };
  const send = (bytes: Uint8Array) => {
    if (ended) return;
    // A page that stopped reading (but kept the connection) catches up when it connects again
    if ((controller.desiredSize ?? 0) < -MAX_QUEUED) {
      end();
      return;
    }
    try {
      controller.enqueue(bytes);
    } catch {
      end();
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel: end,
  });

  // Events wait here until the version is sent, so they follow it
  let early: Uint8Array[] | undefined = [];
  unsubscribe = await hub.subscribe(
    sessionId,
    event => {
      const bytes = encodePageEvent(event);
      if (early) early.push(bytes);
      else send(bytes);
    },
    end,
    { votes, withShow },
  );
  // Read once the hub is listening, so a change after it can't be missed
  const current = await version().catch(() => undefined);
  if (signal.aborted) end();
  // Unless the page went away or the hub closed the stream meanwhile
  if (!ended) {
    signal.addEventListener("abort", end, { once: true });
    send(encoder.encode(`retry: ${retryMs()}\n\n`));
    send(encodeEvent("version", { version: current ?? null }));
    for (const bytes of early) send(bytes);
    stop = setTimeout(end, streamMs);
    ping = setInterval(() => send(PING), heartbeatMs);
  }
  early = undefined;

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      // Tells proxies such as nginx not to buffer the stream
      "X-Accel-Buffering": "no",
    },
  });
}
