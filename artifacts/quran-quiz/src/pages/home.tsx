import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Trophy, Zap, Star, Flame } from "lucide-react";
import { useT } from "@/lib/i18n";

type LevelId = "easy" | "normal" | "hard";
type StyleId = "surah" | "next" | "mix";

const LEVELS: {
  id: LevelId;
  labelKey: "easyLabel" | "normalLabel" | "hardLabel";
  hintKey: "easyHint" | "normalHint" | "hardHint";
  icon: typeof Zap;
}[] = [
  { id: "easy", labelKey: "easyLabel", hintKey: "easyHint", icon: Zap },
  { id: "normal", labelKey: "normalLabel", hintKey: "normalHint", icon: Star },
  { id: "hard", labelKey: "hardLabel", hintKey: "hardHint", icon: Flame },
];

const STYLES: { id: StyleId; labelKey: "modeSurah" | "modeNext" | "modeMix" }[] = [
  { id: "surah", labelKey: "modeSurah" },
  { id: "next", labelKey: "modeNext" },
  { id: "mix", labelKey: "modeMix" },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const t = useT();

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-10">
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

        <p className="text-base text-muted-foreground leading-relaxed mb-8">
          {t("tagline")}
        </p>

        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">
          {t("chooseDifficulty")}
        </p>

        <div className="flex flex-col gap-3 mb-6">
          {LEVELS.map(({ id, labelKey, hintKey, icon: Icon }) => (
            <div
              key={id}
              className="w-full rounded-xl border-2 border-border bg-card p-4 text-start"
            >
              <div className="flex items-center gap-4 mb-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="font-semibold text-foreground">{t(labelKey)}</span>
                  <span className="text-xs text-muted-foreground">{t(hintKey)}</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {STYLES.map(({ id: styleId, labelKey: styleLabelKey }) => (
                  <button
                    key={styleId}
                    onClick={() => setLocation(`/play?difficulty=${id}&style=${styleId}`)}
                    className="px-2 py-2 rounded-lg text-xs font-medium border border-border bg-background hover:border-primary hover:bg-primary/5 hover:text-primary active:scale-[0.97] transition-all"
                  >
                    {t(styleLabelKey)}
                  </button>
                ))}
              </div>
            </div>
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
