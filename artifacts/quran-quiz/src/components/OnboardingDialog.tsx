import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, ArrowRight } from "lucide-react";
import { GOALS, setGoal, skipOnboarding, isOnboarded, type GoalId } from "@/lib/onboarding";
import { useT } from "@/lib/i18n";

/**
 * First-time onboarding dialog.
 *
 * Renders only when the user has never been onboarded. Asks the user to pick
 * a personal goal for using the Quran (memorize, understand translation,
 * spiritual connection, etc.). The choice is stored in localStorage and is
 * later surfaced on the home screen as a motivational reminder.
 */
export default function OnboardingDialog() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<GoalId | null>(null);

  // Show once on mount if the user has never seen onboarding.
  useEffect(() => {
    if (!isOnboarded()) setOpen(true);
  }, []);

  const confirm = () => {
    if (picked) setGoal(picked);
    else skipOnboarding();
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="w-full sm:max-w-lg bg-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="px-6 pt-7 pb-5 text-center border-b border-border bg-gradient-to-b from-primary/8 to-transparent">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 id="onboarding-title" className="text-xl sm:text-2xl font-bold text-foreground mb-1.5">
                {t("onboardingTitle")}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("onboardingSubtitle")}
              </p>
            </div>

            {/* Goal list — scrolls if needed on small phones */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4">
              <div className="grid grid-cols-1 gap-2.5">
                {GOALS.map(g => {
                  const isPicked = picked === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPicked(g.id)}
                      className={`w-full text-start flex items-center gap-3.5 px-4 py-3.5 rounded-2xl border-2 transition-all active:scale-[0.99] ${
                        isPicked
                          ? "border-primary bg-primary/8 ring-2 ring-primary/20"
                          : "border-border bg-card hover:border-primary/40 hover:bg-primary/5"
                      }`}
                      aria-pressed={isPicked}
                    >
                      <span className="text-2xl shrink-0" aria-hidden>{g.emoji}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold text-foreground text-base">
                          {t(g.labelKey)}
                        </span>
                        <span className="block text-xs text-muted-foreground mt-0.5">
                          {t(g.descKey)}
                        </span>
                      </span>
                      {isPicked && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 18 }}
                          className="w-5 h-5 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center text-xs font-bold"
                          aria-hidden
                        >
                          ✓
                        </motion.span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 pb-6 pt-3 border-t border-border bg-card flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <button
                type="button"
                onClick={() => { skipOnboarding(); setOpen(false); }}
                className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline px-2 py-2"
              >
                {t("onboardingSkip")}
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={!picked}
                className="inline-flex items-center justify-center gap-2 px-6 min-h-[52px] rounded-xl bg-primary text-primary-foreground font-bold text-base shadow-lg shadow-primary/25 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {t("onboardingContinue")}
                <ArrowRight className="w-5 h-5 rtl:rotate-180" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
