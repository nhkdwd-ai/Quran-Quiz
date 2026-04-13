import { Router, type IRouter } from "express";
import { logger } from "../lib/logger";

const router: IRouter = Router();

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

  try {
    const upstream = await fetch(targetUrl.toString());
    if (!upstream.ok) {
      res.status(502).json({ error: "Upstream error", status: upstream.status });
      return;
    }

    const contentType = upstream.headers.get("content-type") ?? "audio/mpeg";
    const contentLength = upstream.headers.get("content-length");

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=86400");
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
