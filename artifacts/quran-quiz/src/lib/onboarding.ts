/**
 * Onboarding goal storage.
 *
 * On first visit, the user is asked "What is your goal with the Quran?".
 * We store their answer in localStorage and surface it on the home screen
 * as a motivational reminder — turning a quiz app into a personal journey.
 */

export type GoalId =
  | "memorize"
  | "translation"
  | "spiritual"
  | "recitation"
  | "daily_habit"
  | "explore";

export interface Goal {
  id: GoalId;
  emoji: string;
  /** i18n key for the short label shown on cards/buttons */
  labelKey: string;
  /** i18n key for the one-line description shown under the label */
  descKey: string;
  /** i18n key for the motivational message shown on the home screen */
  motivationKey: string;
}

export const GOALS: Goal[] = [
  { id: "memorize",    emoji: "🧠", labelKey: "goalMemorize",    descKey: "goalMemorizeDesc",    motivationKey: "goalMemorizeMotive" },
  { id: "translation", emoji: "📖", labelKey: "goalTranslation", descKey: "goalTranslationDesc", motivationKey: "goalTranslationMotive" },
  { id: "spiritual",   emoji: "🕌", labelKey: "goalSpiritual",   descKey: "goalSpiritualDesc",   motivationKey: "goalSpiritualMotive" },
  { id: "recitation",  emoji: "🎙️", labelKey: "goalRecitation",  descKey: "goalRecitationDesc",  motivationKey: "goalRecitationMotive" },
  { id: "daily_habit", emoji: "📅", labelKey: "goalDaily",       descKey: "goalDailyDesc",       motivationKey: "goalDailyMotive" },
  { id: "explore",     emoji: "✨", labelKey: "goalExplore",     descKey: "goalExploreDesc",     motivationKey: "goalExploreMotive" },
];

const GOAL_KEY = "quranquiz:goal";
const ONBOARDING_DONE_KEY = "quranquiz:onboarded";
const EVENT = "quranquiz:goal-change";

export function getGoal(): GoalId | null {
  try {
    const raw = localStorage.getItem(GOAL_KEY);
    if (!raw) return null;
    return GOALS.some(g => g.id === raw) ? (raw as GoalId) : null;
  } catch { return null; }
}

export function setGoal(id: GoalId): void {
  try {
    localStorage.setItem(GOAL_KEY, id);
    localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    window.dispatchEvent(new Event(EVENT));
  } catch { /* ignore */ }
}

export function isOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === "1";
  } catch { return false; }
}

/** Mark onboarding as done WITHOUT picking a goal (skip path). */
export function skipOnboarding(): void {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    window.dispatchEvent(new Event(EVENT));
  } catch { /* ignore */ }
}

/** Subscribe to goal-change events. */
export function onGoalChange(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function getGoalById(id: GoalId | null): Goal | null {
  if (!id) return null;
  return GOALS.find(g => g.id === id) ?? null;
}
