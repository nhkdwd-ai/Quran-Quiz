import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Loader2, Trophy, ArrowLeft, Medal } from "lucide-react";
import { useT } from "@/lib/i18n";

type Entry = {
  rank: number;
  playerName: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  gameMode: string;
  difficulty: "easy" | "normal" | "hard" | null;
  createdAt: string;
};

type Filter = "all" | "easy" | "normal" | "hard";

export default function Leaderboard() {
  const [, setLocation] = useLocation();
  const t = useT();
  const [filter, setFilter] = useState<Filter>("all");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const FILTERS: { id: Filter; label: string }[] = [
    { id: "all", label: t("filterAll") },
    { id: "easy", label: t("filterEasy") },
    { id: "normal", label: t("filterNormal") },
    { id: "hard", label: t("filterHard") },
  ];

  const difficultyBadge = (d: Entry["difficulty"]) => {
    if (!d) return null;
    const styles: Record<string, string> = {
      easy: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
      normal: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
      hard: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
    };
    const labelKey = d === "easy" ? "filterEasy" : d === "normal" ? "filterNormal" : "filterHard";
    return (
      <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${styles[d]}`}>
        {t(labelKey)}
      </span>
    );
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);

    const qs = new URLSearchParams({ gameMode: "surah", limit: "20" });
    if (filter !== "all") qs.set("difficulty", filter);

    fetch(`/api/leaderboard?${qs.toString()}`)
      .then(r => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then(data => {
        if (cancelled) return;
        setEntries(data.entries ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [filter]);

  return (
    <div className="flex-1 flex flex-col px-4 sm:px-6 py-6 sm:py-10">
      <div className="w-full max-w-2xl mx-auto flex flex-col flex-1">
        <button
          onClick={() => setLocation("/")}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 self-start transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          {t("home")}
        </button>

        <div className="flex items-center gap-3 mb-6">
          <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary">
            <Trophy className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("leaderboardTitle")}</h1>
            <p className="text-sm text-muted-foreground">{t("leaderboardSubtitle")}</p>
          </div>
        </div>

        {/* Difficulty filter pills */}
        <div className="flex flex-wrap gap-2 mb-5">
          {FILTERS.map(f => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                filter === f.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:border-primary/50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin" />
            <p className="text-sm">{t("loadingScores")}</p>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-16 gap-2 text-muted-foreground">
            <p className="text-sm">{t("loadError")}</p>
            <button
              onClick={() => setFilter(f => f)}
              className="text-sm text-primary hover:underline"
            >
              {t("tryAgain")}
            </button>
          </div>
        )}

        {!loading && !error && entries.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <Trophy className="w-8 h-8 opacity-40" />
            <p className="text-sm">{t("noScoresYet")}</p>
            <button
              onClick={() => setLocation("/")}
              className="mt-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90"
            >
              {t("startQuiz")}
            </button>
          </div>
        )}

        {!loading && !error && entries.length > 0 && (
          <ol className="flex flex-col gap-2">
            {entries.map((e, i) => {
              const isTop3 = e.rank <= 3;
              const medalColor = ["text-yellow-500", "text-gray-400", "text-amber-700"][e.rank - 1];
              return (
                <motion.li
                  key={`${e.playerName}-${e.createdAt}-${i}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-card"
                >
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm shrink-0 ${
                    isTop3 ? "bg-primary/10" : "bg-muted text-muted-foreground"
                  }`}>
                    {isTop3 ? <Medal className={`w-4 h-4 ${medalColor}`} /> : e.rank}
                  </div>
                  <div className="flex flex-col flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="font-semibold text-foreground truncate min-w-0 flex-1"
                        title={e.playerName}
                      >
                        {e.playerName}
                      </span>
                      <span className="shrink-0">{difficultyBadge(e.difficulty)}</span>
                    </div>
                    <span className="text-xs text-muted-foreground truncate">
                      {e.correctAnswers}/{e.totalQuestions} {t("correctLabel")}
                    </span>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-lg font-bold text-primary leading-none">{e.score}</div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">{t("ptsLabel")}</div>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
