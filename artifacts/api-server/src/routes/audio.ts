import { Router, type IRouter } from "express";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// -- Upstream fetch helpers ---------------------------------------------------
// api.alquran.cloud rate-limits / 502s under bursts of ~10+ parallel
// requests. The Quran's text is immutable, so we (a) cache successful
// JSON responses in-memory forever and (b) gate concurrent upstream
// fetches behind a small semaphore + per-URL in-flight dedupe + retry.
// Audio responses are streamed and NOT cached here (the browser caches
// those via Cache-Control: public, max-age=86400 set below).

type CachedJson = { contentType: string; body: Buffer };
// Bounded LRU-ish: when full, drop the oldest insertion. Quran text is
// immutable so we never need to expire by time, only by size to prevent
// unbounded memory growth from URL variation (different ayahs, editions,
// or accidental query-string noise). 4000 entries × ~2KB ≈ 8MB ceiling.
const JSON_CACHE_MAX = 4000;
const jsonCache = new Map<string, CachedJson>();
const inflight = new Map<string, Promise<CachedJson>>();

/** Normalize a proxied URL into a stable cache key by stripping the
 *  client-side cache-buster (`_` query param) and any other purely-cosmetic
 *  noise. Without this, every page load fetches fresh from upstream because
 *  PROXY_CACHE_BUSTER differs per session. */
function cacheKeyFor(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.delete("_");
    // Re-sort for stable ordering in case clients ever reorder params.
    u.searchParams.sort();
    return u.toString();
  } catch {
    return url;
  }
}

const MAX_UPSTREAM_CONCURRENCY = 4;
let activeUpstream = 0;
const waiters: Array<() => void> = [];
async function acquireSlot(): Promise<void> {
  if (activeUpstream < MAX_UPSTREAM_CONCURRENCY) {
    activeUpstream++;
    return;
  }
  await new Promise<void>(resolve => waiters.push(resolve));
  activeUpstream++;
}
function releaseSlot(): void {
  activeUpstream--;
  const next = waiters.shift();
  if (next) next();
}

async function fetchJsonCached(url: string): Promise<CachedJson> {
  const key = cacheKeyFor(url);
  const cached = jsonCache.get(key);
  if (cached) return cached;
  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    let lastStatus = 0;
    for (let attempt = 0; attempt < 4; attempt++) {
      await acquireSlot();
      try {
        const upstream = await fetch(url);
        if (upstream.ok) {
          const contentType = upstream.headers.get("content-type") ?? "application/json";
          const buf = Buffer.from(await upstream.arrayBuffer());
          const entry: CachedJson = { contentType, body: buf };
          // Bounded LRU-ish eviction: when the cache fills, drop the oldest
          // insertion (Map preserves insertion order). Quran text is
          // immutable so even if we re-fetch later it's not a correctness
          // problem, just a latency one.
          if (jsonCache.size >= JSON_CACHE_MAX) {
            const oldest = jsonCache.keys().next().value;
            if (oldest !== undefined) jsonCache.delete(oldest);
          }
          jsonCache.set(key, entry);
          return entry;
        }
        lastStatus = upstream.status;
      } finally {
        releaseSlot();
      }
      await new Promise(r => setTimeout(r, 150 * (attempt + 1)));
    }
    throw new Error(`Upstream failed after retries (last status ${lastStatus})`);
  })();

  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}

router.get("/audio/proxy", async (req, res): Promise<void> => {
  const rawUrl = req.query["url"];
  if (typeof rawUrl !== "string" || !rawUrl) {
    res.status(400).json({ error: "Missing url query parameter" });
    return;
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: "Invalid url parameter" });
    return;
  }

  // Allow proxying from Al-Quran Cloud CDN and Quran Foundation CDN
  const allowedHosts = [
    "cdn.islamic.network",
    "api.alquran.cloud",
    "audio.qurancdn.com",
    "verses.quran.com",
    "download.quranicaudio.com",
    "audio.quran.com",
  ];
  if (!allowedHosts.includes(targetUrl.hostname)) {
    res.status(403).json({ error: "URL not allowed" });
    return;
  }

  // Fast path: cached + concurrency-limited JSON metadata fetch.
  // api.alquran.cloud is bursty-503-prone but its content is immutable,
  // so we can safely cache successful responses for the process lifetime.
  if (targetUrl.hostname === "api.alquran.cloud") {
    try {
      const entry = await fetchJsonCached(targetUrl.toString());
      res.setHeader("Content-Type", entry.contentType);
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.status(200).send(entry.body);
    } catch (err) {
      logger.error({ err, url: targetUrl.toString() }, "JSON proxy error");
      if (!res.headersSent) res.status(502).json({ error: "Upstream error" });
    }
    return;
  }

  try {
    const upstream = await fetch(targetUrl.toString());
    if (!upstream.ok) {
      res.status(502).json({ error: "Upstream error", status: upstream.status });
      return;
    }

    const contentType = upstream.headers.get("content-type") ?? "audio/mpeg";
    // NOTE: do NOT forward upstream's Content-Length. Node's fetch transparently
    // decompresses gzip/brotli responses, so the decoded body we stream out is
    // typically larger than upstream's Content-Length (which refers to the
    // compressed size). Forwarding it makes browsers truncate the response,
    // breaking JSON parsing for proxied api.alquran.cloud calls.
    const upstreamEncoding = upstream.headers.get("content-encoding");
    const isDecompressed = upstreamEncoding && upstreamEncoding !== "identity";
    const contentLength = isDecompressed ? null : upstream.headers.get("content-length");

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    // Only cache audio bytes aggressively. JSON metadata (e.g. proxied
    // api.alquran.cloud responses) must not be cached — a stale/truncated
    // response would otherwise lock users into the offline fallback for a day.
    if (contentType.startsWith("audio/")) {
      res.setHeader("Cache-Control", "public, max-age=86400");
    } else {
      res.setHeader("Cache-Control", "no-store");
    }
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    if (contentLength) {
      res.setHeader("Content-Length", contentLength);
    }

    if (!upstream.body) {
      res.status(502).json({ error: "No response body" });
      return;
    }

    const reader = upstream.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const canContinue = res.write(value);
        if (!canContinue) {
          await new Promise<void>(resolve => res.once("drain", resolve));
        }
      }
      res.end();
    };

    await pump();
  } catch (err) {
    logger.error({ err, url: targetUrl.toString() }, "Audio proxy error");
    if (!res.headersSent) {
      res.status(502).json({ error: "Failed to fetch audio" });
    }
  }
});

export default router;
