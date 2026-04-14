import { Router, type IRouter } from "express";
import { desc, eq, and, avg, max, count, sql } from "drizzle-orm";
import { db, scoresTable } from "@workspace/db";
import {
  ListScoresQueryParams,
  CreateScoreBody,
  GetLeaderboardQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/scores", async (req, res): Promise<void> => {
  const query = ListScoresQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { limit = 20, gameMode, difficulty } = query.data;

  const conditions = [];
  if (gameMode) conditions.push(eq(scoresTable.gameMode, gameMode));
  if (difficulty) conditions.push(eq(scoresTable.difficulty, difficulty));

  const scores = await db
    .select()
    .from(scoresTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(scoresTable.createdAt))
    .limit(limit);

  res.json(scores.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
  })));
});

router.post("/scores", async (req, res): Promise<void> => {
  const parsed = CreateScoreBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [score] = await db
    .insert(scoresTable)
    .values(parsed.data)
    .returning();

  res.status(201).json({
    ...score,
    createdAt: score.createdAt.toISOString(),
  });
});

router.get("/leaderboard", async (req, res): Promise<void> => {
  const query = GetLeaderboardQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { limit = 10, gameMode, difficulty } = query.data;

  const conditions = [];
  if (gameMode) conditions.push(eq(scoresTable.gameMode, gameMode));
  if (difficulty) conditions.push(eq(scoresTable.difficulty, difficulty));

  const scores = await db
    .select()
    .from(scoresTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(scoresTable.score))
    .limit(limit);

  const entries = scores.map((s, index) => ({
    rank: index + 1,
    playerName: s.playerName,
    score: s.score,
    correctAnswers: s.correctAnswers,
    totalQuestions: s.totalQuestions,
    gameMode: s.gameMode,
    difficulty: s.difficulty ?? null,
    createdAt: s.createdAt.toISOString(),
  }));

  res.json({
    entries,
    gameMode: gameMode ?? "all",
  });
});

router.get("/stats", async (_req, res): Promise<void> => {
  const [totals] = await db
    .select({
      totalGamesPlayed: count(scoresTable.id),
      averageScore: avg(scoresTable.score),
      topScore: max(scoresTable.score),
    })
    .from(scoresTable);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [todayStats] = await db
    .select({ count: count(scoresTable.id) })
    .from(scoresTable)
    .where(sql`${scoresTable.createdAt} >= ${today}`);

  const modeRows = await db
    .select({
      gameMode: scoresTable.gameMode,
      cnt: count(scoresTable.id),
    })
    .from(scoresTable)
    .groupBy(scoresTable.gameMode)
    .orderBy(desc(count(scoresTable.id)))
    .limit(1);

  const mostPlayedMode = modeRows.length > 0 ? modeRows[0].gameMode : "surah";

  res.json({
    totalGamesPlayed: totals.totalGamesPlayed ?? 0,
    totalPlayersToday: todayStats.count ?? 0,
    averageScore: Number(totals.averageScore ?? 0),
    topScore: totals.topScore ?? 0,
    mostPlayedMode,
  });
});

export default router;
