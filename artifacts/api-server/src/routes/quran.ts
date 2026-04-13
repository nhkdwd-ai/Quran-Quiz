import { Router, type IRouter } from "express";
import { getQFClient, hasQFCredentials, QF_USER_API_URL } from "../lib/quran-foundation";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const CLIENT_ID = process.env["QURAN_CLIENT_ID"] ?? "";

// ── Chapter / Surah list ─────────────────────────────────────────────────────

let chaptersCache: unknown[] | null = null;

router.get("/quran/chapters", async (_req, res): Promise<void> => {
  const client = getQFClient();
  if (!client) {
    res.status(503).json({ error: "Quran Foundation credentials not configured", qfEnabled: false });
    return;
  }

  if (chaptersCache) {
    res.json({ chapters: chaptersCache, qfEnabled: true });
    return;
  }

  try {
    const chapters = await client.chapters.findAll();
    chaptersCache = chapters as unknown[];
    res.json({ chapters, qfEnabled: true });
  } catch (err) {
    logger.error({ err }, "Failed to fetch QF chapters");
    res.status(502).json({ error: "Failed to fetch chapters from Quran Foundation" });
  }
});

// ── Recitations (reciters) list ──────────────────────────────────────────────

// Cache per chapter to avoid refetching
const recitationsCache: Record<string, unknown[]> = {};

router.get("/quran/recitations", async (_req, res): Promise<void> => {
  const client = getQFClient();
  if (!client) {
    res.status(503).json({ error: "Quran Foundation credentials not configured", qfEnabled: false });
    return;
  }

  try {
    // Use chapter 1 (Al-Fatiha) to get the list of available recitations
    const cached = recitationsCache["1"];
    if (cached) {
      res.json({ recitations: cached, qfEnabled: true });
      return;
    }
    const recitations = await client.audio.findAllChapterRecitations("1");
    recitationsCache["1"] = recitations as unknown[];
    res.json({ recitations, qfEnabled: true });
  } catch (err) {
    logger.error({ err }, "Failed to fetch QF recitations");
    res.status(502).json({ error: "Failed to fetch recitations from Quran Foundation" });
  }
});

// ── Verse audio URL ──────────────────────────────────────────────────────────

// Cache verse audio per chapter+recitation combination
const verseAudioCache: Record<string, unknown[]> = {};

router.get("/quran/verse-audio", async (req, res): Promise<void> => {
  const client = getQFClient();
  if (!client) {
    res.status(503).json({ error: "Quran Foundation credentials not configured", qfEnabled: false });
    return;
  }

  const { surah, ayah, recitationId } = req.query as Record<string, string>;
  if (!surah || !ayah || !recitationId) {
    res.status(400).json({ error: "surah, ayah, and recitationId are required" });
    return;
  }

  const cacheKey = `${surah}_${recitationId}`;
  try {
    if (!verseAudioCache[cacheKey]) {
      const { audioFiles } = await client.audio.findVerseRecitationsByChapter(surah, recitationId);
      verseAudioCache[cacheKey] = audioFiles as unknown[];
    }

    const verses = verseAudioCache[cacheKey] as Array<{ verseKey: string; url: string }>;
    const verseKey = `${surah}:${ayah}`;
    const found = verses.find((v) => v.verseKey === verseKey);

    if (!found) {
      res.status(404).json({ error: `No audio found for verse ${verseKey}` });
      return;
    }

    res.json({ url: found.url, verseKey: found.verseKey, qfEnabled: true });
  } catch (err) {
    logger.error({ err }, "Failed to fetch QF verse audio");
    res.status(502).json({ error: "Failed to fetch verse audio from Quran Foundation" });
  }
});

/** Check whether QF credentials are configured */
router.get("/quran/status", (_req, res): void => {
  res.json({ qfEnabled: hasQFCredentials() });
});

// ── User API proxy routes (require logged-in session) ───────────────────────

function requireQFUser(req: any, res: any, next: any) {
  if (!(req.session as any)?.qfAccessToken) {
    res.status(401).json({ error: "Not logged in with Quran Foundation" });
    return;
  }
  next();
}

function qfUserHeaders(req: any) {
  return {
    "Content-Type": "application/json",
    "x-auth-token": (req.session as any).qfAccessToken,
    "x-client-id": CLIENT_ID,
    "x-timezone": req.headers["x-timezone"] ?? "UTC",
  };
}

/** Record a reading session when user plays a question */
router.post("/user/reading-session", requireQFUser, async (req, res): Promise<void> => {
  const { chapterNumber, verseNumber } = req.body;
  if (!chapterNumber || !verseNumber) {
    res.status(400).json({ error: "chapterNumber and verseNumber are required" });
    return;
  }

  try {
    const upstream = await fetch(`${QF_USER_API_URL}/api/v1/user/reading-sessions`, {
      method: "POST",
      headers: qfUserHeaders(req),
      body: JSON.stringify({ chapterNumber, verseNumber }),
    });
    const data = await upstream.json();
    res.status(upstream.ok ? 200 : upstream.status).json(data);
  } catch (err) {
    logger.error({ err }, "Failed to record reading session");
    res.status(502).json({ error: "Failed to record reading session" });
  }
});

/** Record an activity day when user completes a quiz */
router.post("/user/activity-day", requireQFUser, async (req, res): Promise<void> => {
  const { seconds, ranges } = req.body;
  if (!seconds || !ranges) {
    res.status(400).json({ error: "seconds and ranges are required" });
    return;
  }

  try {
    const upstream = await fetch(`${QF_USER_API_URL}/api/v1/user/activity-days`, {
      method: "POST",
      headers: qfUserHeaders(req),
      body: JSON.stringify({
        type: "QURAN",
        seconds,
        ranges,
        mushafId: 1,
      }),
    });
    const data = await upstream.json();
    res.status(upstream.ok ? 200 : upstream.status).json(data);
  } catch (err) {
    logger.error({ err }, "Failed to record activity day");
    res.status(502).json({ error: "Failed to record activity day" });
  }
});

/** Get user's current streak */
router.get("/user/streaks", requireQFUser, async (req, res): Promise<void> => {
  try {
    const upstream = await fetch(
      `${QF_USER_API_URL}/api/v1/user/streaks?type=QURAN&status=ACTIVE&first=1`,
      { headers: qfUserHeaders(req) }
    );
    const data = await upstream.json();
    res.status(upstream.ok ? 200 : upstream.status).json(data);
  } catch (err) {
    logger.error({ err }, "Failed to fetch streaks");
    res.status(502).json({ error: "Failed to fetch streaks" });
  }
});

export default router;
