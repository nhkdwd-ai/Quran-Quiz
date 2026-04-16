import { and, eq, isNull } from "drizzle-orm";
import { db, scoresTable } from "@workspace/db";
import { logger } from "./logger";

/**
 * One-time idempotent backfill: any score with a perfect 100% result but no
 * recorded difficulty gets tagged as "easy" so those legacy entries show up
 * under the Easy filter on the leaderboard.
 *
 * Safe to run on every boot: once updated, those rows no longer match the
 * `difficulty IS NULL` condition, so subsequent runs are no-ops.
 */
export async function backfillPerfectScoreDifficulty(): Promise<void> {
  try {
    const updated = await db
      .update(scoresTable)
      .set({ difficulty: "easy" })
      .where(
        and(
          eq(scoresTable.correctAnswers, scoresTable.totalQuestions),
          isNull(scoresTable.difficulty),
        ),
      )
      .returning({ id: scoresTable.id, playerName: scoresTable.playerName });

    if (updated.length > 0) {
      logger.info(
        { count: updated.length, ids: updated.map((u) => u.id) },
        "Backfilled perfect-score rows to difficulty=easy",
      );
    }
  } catch (err) {
    logger.error({ err }, "Failed to run perfect-score difficulty backfill");
  }
}
