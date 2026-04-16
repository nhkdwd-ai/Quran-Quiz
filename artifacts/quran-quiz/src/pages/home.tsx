import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Trophy, Zap, Star, Flame } from "lucide-react";

type Level = {
  id: "easy" | "normal" | "hard";
  label: string;
  hint: string;
  icon: typeof Zap;
};

const LEVELS: Level[] = [
  { id: "easy", label: "Easy", hint: "Short Juz 30 surahs", icon: Zap },
  { id: "normal", label: "Normal", hint: "Popular well-known surahs", icon: Star },
  { id: "hard", label: "Hafiz Mode", hint: "Deep ayahs from surahs 1–77", icon: Flame },
];

export default function Home() {
  const [, setLocation] = useLocation();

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
          Read an ayah, pick the correct surah.
        </p>

        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">
          Choose difficulty
        </p>

        <div className="flex flex-col gap-2.5 mb-6">
          {LEVELS.map(({ id, label, hint, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setLocation(`/play?difficulty=${id}`)}
              className="w-full flex items-center gap-4 px-5 py-4 rounded-xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 active:scale-[0.98] transition-all text-left"
            >
              <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary shrink-0">
                <Icon className="w-5 h-5" />
              </span>
              <span className="flex flex-col flex-1 min-w-0">
                <span className="font-semibold text-foreground">{label}</span>
                <span className="text-xs text-muted-foreground">{hint}</span>
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={() => setLocation("/leaderboard")}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
        >
          <Trophy className="w-4 h-4" />
          View Leaderboard
        </button>

        <p className="text-xs text-muted-foreground mt-6">10 questions · about a minute</p>
      </motion.div>
    </div>
  );
}
