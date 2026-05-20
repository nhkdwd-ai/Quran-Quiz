import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Zap, Star, Flame, Pencil } from "lucide-react";
import { useT } from "@/lib/i18n";
import OnboardingDialog from "@/components/OnboardingDialog";
import { getGoal, getGoalById, isOnboarded, onGoalChange, skipOnboarding } from "@/lib/onboarding";

type LevelId = "easy" | "normal" | "hard";

const LEVELS: { id: LevelId; labelKey: "easyLabel" | "normalLabel" | "hardLabel"; hintKey: "easyHint" | "normalHint" | "hardHint"; icon: typeof Zap }[] = [
  { id: "easy", labelKey: "easyLabel", hintKey: "easyHint", icon: Zap },
  { id: "normal", labelKey: "normalLabel", hintKey: "normalHint", icon: Star },
  { id: "hard", labelKey: "hardLabel", hintKey: "hardHint", icon: Flame },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const t = useT();

  // Track the saved goal so we can show a motivational banner. Re-reads
  // from localStorage on goal-change events fired by OnboardingDialog.
  const [goalId, setGoalId] = useState(() => getGoal());
  // Re-render the dialog when the user taps "Change" — we wipe the
  // onboarded flag so the dialog opens again.
  const [dialogKey, setDialogKey] = useState(0);

  useEffect(() => {
    const cb = () => setGoalId(getGoal());
    return onGoalChange(cb);
  }, []);

  const goal = getGoalById(goalId);

  const handleChangeGoal = () => {
    // Reset the onboarding flag so the dialog re-opens, then bump the key
    // so the dialog component remounts and runs its first-visit check.
    try { localStorage.removeItem("quranquiz:onboarded"); } catch { /* ignore */ }
    setDialogKey(k => k + 1);
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-10">
      <OnboardingDialog key={dialogKey} />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md text-center"
      >
        <div className="flex justify-center mb-5" aria-hidden>
          <span
            dir="rtl"
            className="block text-4xl sm:text-5xl text-primary font-arabic leading-none text-center"
          >
            ﷽
          </span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-3">
          Quran<span className="text-primary">Quiz</span>
        </h1>

        <p className="text-base text-muted-foreground leading-relaxed mb-6">
          {t("tagline")}
        </p>

        {/* Motivational goal banner — only after onboarding picks a goal.
            Subtle gradient + the user's chosen emoji, plus a "Change" link
            so they can pick a different goal anytime. */}
        <AnimatePresence>
          {goal && (
            <motion.div
              key={goal.id}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="mb-6 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/8 via-primary/5 to-transparent px-4 py-3.5 text-start"
            >
              <div className="flex items-start gap-3">
                <span className="text-2xl shrink-0 leading-none mt-0.5" aria-hidden>{goal.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] uppercase tracking-wider text-primary font-semibold">
                      {t("yourGoal")}
                    </p>
                    <button
                      type="button"
                      onClick={handleChangeGoal}
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      {t("changeGoal")}
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-foreground mt-0.5 truncate">
                    {t(goal.labelKey)}
                  </p>
                  <p className="text-xs text-muted-foreground leading-snug mt-1">
                    {t(goal.motivationKey)}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">
          {t("chooseDifficulty")}
        </p>

        <div className="flex flex-col gap-2.5 mb-6">
          {LEVELS.map(({ id, labelKey, hintKey, icon: Icon }) => (
            <motion.button
              key={id}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                // If a user lands directly without going through onboarding
                // (e.g. they skipped earlier), make sure we don't keep
                // re-prompting on the play screen.
                if (!isOnboarded()) skipOnboarding();
                setLocation(`/play?difficulty=${id}`);
              }}
              className="w-full flex items-center gap-4 px-5 py-4 rounded-xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 transition-colors text-start"
            >
              <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary shrink-0">
                <Icon className="w-5 h-5" />
              </span>
              <span className="flex flex-col flex-1 min-w-0">
                <span className="font-semibold text-foreground">{t(labelKey)}</span>
                <span className="text-xs text-muted-foreground">{t(hintKey)}</span>
              </span>
            </motion.button>
          ))}
        </div>

        <button
          onClick={() => setLocation("/leaderboard")}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
        >
          <Trophy className="w-4 h-4" />
          {t("viewLeaderboard")}
        </button>

        <p className="text-xs text-muted-foreground mt-6">{t("quizInfo")}</p>
      </motion.div>
    </div>
  );
}
