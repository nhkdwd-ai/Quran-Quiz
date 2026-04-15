import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { BookOpen, Mic2, Layers, BookMarked, ChevronRight, CalendarDays, CheckCircle2, Flame, Zap, Target, Play, Pause, Loader2, GraduationCap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  isDailyChallengeDone, getStreak, getTopMistakes, getSurahs,
  getPersonalStats, getUnlockedAchievements, ACHIEVEMENTS,
  getDailyAyahInfo, getAyahDetails, getTotalMistakeCount,
  type Surah, type PersonalStats, type Difficulty, type JuzFilter, type AyahDetails,
} from "@/lib/quran-api";

const modes = [
  {
    id: "surah",
    title: "Guess the Surah",
    description: "Listen to a recitation and identify which Surah it belongs to.",
    icon: BookOpen,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
    border: "hover:border-emerald-500/50",
    points: "10 pts/question",
  },
  {
    id: "reciter",
    title: "Guess the Reciter",
    description: "Listen to a famous reciter and identify who is reciting.",
    icon: Mic2,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    border: "hover:border-amber-500/50",
    points: "10 pts/question",
  },
  {
    id: "both",
    title: "Guess Both",
    description: "The ultimate challenge — identify both the Surah and the reciter.",
    icon: Layers,
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
    border: "hover:border-indigo-500/50",
    points: "20 pts/question",
  },
  {
    id: "continue",
    title: "Continue the Ayah",
    description: "Listen to an ayah — then pick which ayah comes next. Perfect for memorisation.",
    icon: BookMarked,
    color: "text-rose-500",
    bg: "bg-rose-500/10",
    border: "hover:border-rose-500/50",
    points: "10 pts/question",
    badge: "New",
  },
];

const difficulties: { id: Difficulty; label: string; description: string; badge?: string }[] = [
  { id: "easy",   label: "Easy",       description: "Full clips · Last 5 Juz" },
  { id: "normal", label: "Normal",     description: "Full clips · All Surahs" },
  { id: "hard",   label: "Hafiz Mode", description: "12s clip + reveal more · All Surahs" },
];

const juzOptions: { id: JuzFilter; label: string }[] = [
  { id: "all",    label: "All Surahs" },
  { id: "last5",  label: "Last 5 Juz (Juz 26–30)" },
  { id: "last10", label: "Last 10 Juz (Juz 21–30)" },
  { id: "last15", label: "Last 15 Juz (Juz 16–30)" },
  { id: "juz30",  label: "Juz 30 Only" },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

function getDailyLabel() {
  const d = new Date();
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function streakMessage(n: number): string {
  if (n === 0) return "Play today to start your streak!";
  if (n === 1) return "You played today — come back tomorrow to build it up!";
  if (n < 7) return `${n} days in a row — keep it going!`;
  if (n < 30) return `${n} days strong! You're on a roll 🔥`;
  return `${n} days — mashaAllah, incredible dedication!`;
}

export default function Home() {
  const [, setLocation] = useLocation();
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [juzFilter, setJuzFilter] = useState<JuzFilter>("all");
  const [dailyDone, setDailyDone] = useState(false);
  const [streak, setStreak] = useState(0);
  const [weakSpots, setWeakSpots] = useState<Array<{ surah: Surah; times: number }>>([]);
  const [stats, setStats] = useState<PersonalStats>({ gamesPlayed: 0, bestScore: 0, totalCorrect: 0, totalQuestions: 0 });
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());

  const [trainingMistakeCount, setTrainingMistakeCount] = useState(0);

  // Ayah of the Day
  const [dailyAyah, setDailyAyah] = useState<AyahDetails | null>(null);
  const [ayahLoading, setAyahLoading] = useState(true);
  const [ayahPlaying, setAyahPlaying] = useState(false);
  const ayahAudioRef = useRef<HTMLAudioElement | null>(null);
  const dailyAyahInfo = getDailyAyahInfo();

  useEffect(() => {
    setDailyDone(isDailyChallengeDone());
    setStreak(getStreak());
    setStats(getPersonalStats());
    setUnlockedIds(getUnlockedAchievements());
    getSurahs().then(surahs => {
      setWeakSpots(getTopMistakes(surahs, 6));
    }).catch(() => {});
    setTrainingMistakeCount(getTotalMistakeCount());
    getAyahDetails(dailyAyahInfo.surah, dailyAyahInfo.ayah).then(d => {
      setDailyAyah(d);
      setAyahLoading(false);
    }).catch(() => setAyahLoading(false));
  }, []);

  const toggleAyahAudio = () => {
    if (!ayahAudioRef.current || !dailyAyah) return;
    if (ayahPlaying) {
      ayahAudioRef.current.pause();
    } else {
      ayahAudioRef.current.src = dailyAyah.audioUrl;
      ayahAudioRef.current.play().catch(() => {});
    }
  };

  const handlePlay = (modeId: string) => {
    const effectiveJuz = difficulty === "easy" && juzFilter === "all" ? "last5" : juzFilter;
    setLocation(`/play?mode=${modeId}&difficulty=${difficulty}&juz=${effectiveJuz}`);
  };

  const handleDaily = () => {
    setLocation("/play?mode=surah&difficulty=normal&juz=all&daily=true");
  };

  const handleWeakSpots = () => {
    const effectiveJuz = difficulty === "easy" && juzFilter === "all" ? "last5" : juzFilter;
    setLocation(`/play?mode=surah&difficulty=${difficulty}&juz=${effectiveJuz}&weak=true`);
  };

  const handleTraining = () => {
    setLocation(`/play?mode=surah&difficulty=${difficulty}&juz=all&training=true`);
  };

  return (
    <div className="flex-1 container mx-auto max-w-5xl px-4 py-10 md:py-16 flex flex-col items-center">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center max-w-2xl mx-auto mb-10"
      >
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-2xl mb-5">
          <GraduationCap className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
          Your Quran <span className="text-primary">Learning Hub</span>
        </h1>
        <p className="text-base md:text-lg text-muted-foreground leading-relaxed">
          A daily structured system to help you build a Quran habit, improve memorization, and track your progress over time.
        </p>
      </motion.div>

      {/* Daily Learning Plan CTA */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06, type: "spring", stiffness: 260, damping: 24 }}
        className="w-full max-w-4xl mb-5"
      >
        <div
          onClick={() => setLocation("/learn")}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/20 via-primary/10 to-primary/5 border-2 border-primary/30 hover:border-primary/50 px-6 py-5 cursor-pointer transition-all group"
        >
          <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(ellipse at 5% 50%, rgba(var(--primary-rgb, 34,197,94),0.12) 0%, transparent 60%)" }} />
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
              <span className="text-3xl">📚</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="font-bold text-base text-primary">Daily Learning Plan</p>
                <Badge className="text-[10px] bg-primary/10 text-primary border-primary/20">New</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Listen → Read → Quiz. A structured 3-step plan focused on today's surah. With reciter recommendations and beginner guidance.
              </p>
            </div>
            <div className="flex-shrink-0">
              <Button size="sm" className="gap-1.5">
                Start Learning <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Streak hero banner ── */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.08, type: "spring", stiffness: 280, damping: 22 }}
        className="w-full max-w-4xl mb-5"
      >
        {streak >= 2 ? (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-yellow-500/10 border border-orange-500/30 px-6 py-4 flex items-center gap-4">
            <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(ellipse at 10% 50%, rgba(251,146,60,0.18) 0%, transparent 60%)" }} />
            <motion.span
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="text-4xl select-none"
            >🔥</motion.span>
            <div className="flex-1 min-w-0">
              <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
                You're on a <span className="text-2xl">{streak}</span> day streak!
              </p>
              <p className="text-sm text-orange-700/70 dark:text-orange-300/70 mt-0.5">
                {dailyDone ? "Daily complete ✅ — Come back tomorrow to keep the flame alive." : "Play today's challenge to keep your streak going!"}
              </p>
            </div>
            {!dailyDone && (
              <button
                onClick={handleDaily}
                className="flex-shrink-0 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold px-4 py-2 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                Play Now
              </button>
            )}
          </div>
        ) : streak === 1 ? (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500/15 via-card/80 to-card/60 border border-amber-500/25 px-6 py-4 flex items-center gap-4">
            <span className="text-3xl select-none">🔥</span>
            <div className="flex-1 min-w-0">
              <p className="text-base font-bold text-amber-600 dark:text-amber-400">Day 1 streak started!</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {dailyDone ? "Come back tomorrow for a new challenge to keep it going." : "Complete today's challenge to lock in your streak."}
              </p>
            </div>
            {!dailyDone && (
              <button
                onClick={handleDaily}
                className="flex-shrink-0 bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold px-4 py-2 rounded-xl transition-all"
              >
                Play Now
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-card/50 border border-border/50 px-6 py-4 flex items-center gap-4">
            <span className="text-3xl select-none text-muted-foreground/50">🔥</span>
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold">No streak yet</p>
              <p className="text-sm text-muted-foreground mt-0.5">Play today's challenge to start your streak!</p>
            </div>
            <button
              onClick={handleDaily}
              className="flex-shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl transition-all"
            >
              Start Now
            </button>
          </div>
        )}
      </motion.div>

      {/* Streak + Daily row */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="w-full max-w-4xl mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        {/* Streak card */}
        <div className="bg-card/50 border border-border/50 rounded-2xl px-5 py-4 flex items-center gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${streak > 0 ? "bg-orange-500/10" : "bg-muted/40"}`}>
            <Flame className={`w-6 h-6 ${streak > 0 ? "text-orange-500" : "text-muted-foreground"}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className={`text-3xl font-bold ${streak > 0 ? "text-orange-500" : "text-muted-foreground"}`}>{streak}</span>
              <span className="text-sm font-medium text-muted-foreground">day streak</span>
            </div>
            <p className="text-xs text-muted-foreground/70 truncate">{streakMessage(streak)}</p>
          </div>
        </div>

        {/* Daily challenge card */}
        <div
          className={`relative overflow-hidden rounded-2xl border-2 px-5 py-4 flex items-center justify-between gap-3 transition-all ${
            dailyDone
              ? "border-green-500/30 bg-green-500/5"
              : "border-primary/40 bg-primary/5 hover:bg-primary/10 cursor-pointer"
          }`}
          onClick={!dailyDone ? handleDaily : undefined}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${dailyDone ? "bg-green-500/10" : "bg-primary/10"}`}>
              {dailyDone
                ? <CheckCircle2 className="w-5 h-5 text-green-500" />
                : <CalendarDays className="w-5 h-5 text-primary" />
              }
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">Daily Challenge</span>
                {dailyDone && <Badge className="text-xs bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">Done</Badge>}
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {dailyDone ? "Come back tomorrow!" : `${getDailyLabel()} · 5 questions`}
              </p>
            </div>
          </div>
          {!dailyDone && (
            <Button size="sm" className="flex-shrink-0">Play</Button>
          )}
        </div>
      </motion.div>

      {/* Personal stats bar */}
      {stats.gamesPlayed > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="w-full max-w-4xl mb-4"
        >
          <div className="bg-card/50 border border-border/50 rounded-2xl px-5 py-3 grid grid-cols-3 divide-x divide-border/50">
            <div className="text-center px-3">
              <p className="text-2xl font-bold text-primary">{stats.gamesPlayed}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Games Played</p>
            </div>
            <div className="text-center px-3">
              <p className="text-2xl font-bold text-primary">{stats.bestScore}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Best Score</p>
            </div>
            <div className="text-center px-3">
              <p className="text-2xl font-bold text-primary">
                {stats.totalQuestions > 0 ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) : 0}%
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Accuracy</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Ayah of the Day */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.16 }}
        className="w-full max-w-4xl mb-5"
      >
        <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card/80 to-card/60 p-5">
          <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: "radial-gradient(circle at 80% 20%, var(--primary) 0%, transparent 60%)" }} />
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">📖</span>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Ayah of the Day</p>
            </div>
            <Badge variant="outline" className="text-xs border-primary/30 text-primary/80">
              {dailyAyah?.surahEnglishName ?? `Surah ${dailyAyahInfo.surah}`} · {dailyAyahInfo.ayah}
            </Badge>
          </div>

          {ayahLoading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Loading today's ayah…</span>
            </div>
          ) : dailyAyah ? (
            <div className="space-y-3">
              {/* Theme badge */}
              <p className="text-xs text-muted-foreground italic">{dailyAyahInfo.theme}</p>

              {/* Arabic text */}
              <p
                dir="rtl"
                lang="ar"
                className="text-2xl leading-loose text-foreground font-medium text-right"
                style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
              >
                {dailyAyah.arabicText}
              </p>

              {/* Translation */}
              <p className="text-sm text-muted-foreground italic leading-relaxed border-l-2 border-primary/30 pl-3">
                "{dailyAyah.translation}"
              </p>

              {/* Actions row */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={toggleAyahAudio}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary transition-all"
                >
                  {ayahPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {ayahPlaying ? "Pause" : "Listen"}
                </button>
                <button
                  onClick={() => setLocation(`/play?mode=surah&difficulty=${difficulty}&juz=all`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-border hover:border-primary/40 text-muted-foreground hover:text-foreground transition-all"
                >
                  Quiz on {dailyAyah.surahEnglishName}
                </button>
                <audio
                  ref={ayahAudioRef}
                  onPlay={() => setAyahPlaying(true)}
                  onPause={() => setAyahPlaying(false)}
                  onEnded={() => setAyahPlaying(false)}
                />
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-4 text-center">Could not load today's ayah.</p>
          )}
        </div>
      </motion.div>

      {/* Achievements */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.17 }}
        className="w-full max-w-4xl mb-5"
      >
        <div className="bg-card/50 border border-border/50 rounded-2xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Achievements</p>
          <div className="grid grid-cols-4 gap-2">
            {ACHIEVEMENTS.map(a => {
              const unlocked = unlockedIds.has(a.id);
              return (
                <div
                  key={a.id}
                  title={`${a.title}: ${a.description}`}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center transition-all ${
                    unlocked
                      ? "bg-primary/5 border-primary/20"
                      : "bg-muted/20 border-border/30 opacity-40 grayscale"
                  }`}
                >
                  <span className="text-2xl">{a.emoji}</span>
                  <span className="text-xs font-semibold leading-tight">{a.title}</span>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Weak spots panel */}
      {weakSpots.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="w-full max-w-4xl mb-6"
        >
          <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3 gap-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-orange-500" />
                <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">Your Weak Spots</p>
                <span className="text-xs text-muted-foreground">— surahs you've missed most</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="flex-shrink-0 border-orange-500/30 text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 gap-1.5"
                onClick={handleWeakSpots}
              >
                <Zap className="w-3.5 h-3.5" />
                Practice These
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {weakSpots.map(({ surah, times }) => (
                <div
                  key={surah.number}
                  className="flex items-center gap-1.5 bg-background/60 border border-orange-500/20 rounded-lg px-2.5 py-1"
                >
                  <span className="text-sm font-medium">{surah.englishName}</span>
                  <span className="text-xs text-orange-500 font-semibold">×{times}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Personal Training Mode */}
      {trainingMistakeCount > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.19 }}
          className="w-full max-w-4xl mb-6"
        >
          <div
            className="relative overflow-hidden rounded-2xl border-2 border-purple-500/30 bg-gradient-to-br from-purple-500/10 via-card/80 to-card/60 px-5 py-4 flex items-center justify-between gap-3 hover:border-purple-500/50 cursor-pointer transition-all"
            onClick={handleTraining}
          >
            <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: "radial-gradient(circle at 20% 50%, #a855f7 0%, transparent 60%)" }} />
            <div className="flex items-center gap-3 min-w-0 relative z-10">
              <div className="w-11 h-11 rounded-xl bg-purple-500/15 flex items-center justify-center flex-shrink-0">
                <span className="text-xl">🧠</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-purple-700 dark:text-purple-300">Personal Training</span>
                  <Badge className="text-xs bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                    {trainingMistakeCount} mistake{trainingMistakeCount !== 1 ? "s" : ""} to fix
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  Revisit your wrong answers · similar ayahs · full surah range
                </p>
              </div>
            </div>
            <Button
              size="sm"
              className="flex-shrink-0 relative z-10 bg-purple-600 hover:bg-purple-700 text-white border-0"
              onClick={e => { e.stopPropagation(); handleTraining(); }}
            >
              Train Now
            </Button>
          </div>
        </motion.div>
      )}

      {/* Settings */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
        className="w-full max-w-4xl mb-8 space-y-4"
      >
        {/* Difficulty */}
        <div className="bg-card/50 border border-border/50 rounded-2xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Difficulty</p>
          <div className="flex flex-wrap gap-2">
            {difficulties.map(d => (
              <button
                key={d.id}
                onClick={() => {
                  setDifficulty(d.id);
                  if (d.id === "easy") setJuzFilter("last5");
                  if (d.id !== "easy" && juzFilter === "last5") setJuzFilter("all");
                }}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border-2 ${
                  difficulty === d.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/40 text-muted-foreground"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {d.label}
                  {d.badge && (
                    <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">
                      {d.badge}
                    </span>
                  )}
                </span>
                <span className="block text-xs font-normal opacity-70">{d.description}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Juz filter */}
        <div className="bg-card/50 border border-border/50 rounded-2xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Juz / Surah Range</p>
          <div className="flex flex-wrap gap-2">
            {juzOptions.map(opt => (
              <button
                key={opt.id}
                onClick={() => setJuzFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                  juzFilter === opt.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/40 text-muted-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Practice Mode section header */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="w-full max-w-4xl mb-1"
      >
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-border/50" />
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground px-2">
            🎮 Practice & Test Mode
          </p>
          <div className="flex-1 h-px bg-border/50" />
        </div>
        <p className="text-xs text-muted-foreground text-center mt-2 mb-5">
          Use these modes to reinforce what you've learned — test your knowledge, track weak spots, and build confidence.
        </p>
      </motion.div>

      {/* Mode cards */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-4xl"
      >
        {modes.map(mode => (
          <motion.div key={mode.id} variants={itemVariants}>
            <Card
              className={`h-full cursor-pointer transition-all duration-300 hover:shadow-xl border-border/50 bg-card/50 backdrop-blur-sm group ${mode.border}`}
              onClick={() => handlePlay(mode.id)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${mode.bg} group-hover:scale-110 transition-transform duration-300`}>
                    <mode.icon className={`w-6 h-6 ${mode.color}`} />
                  </div>
                  <div className="flex items-center gap-2">
                    {mode.badge && (
                      <Badge variant="secondary" className="text-xs bg-rose-500/10 text-rose-500 border-rose-500/20">
                        {mode.badge}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground font-medium">{mode.points}</span>
                  </div>
                </div>
                <CardTitle className="text-lg mt-3">{mode.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm text-muted-foreground leading-relaxed">
                  {mode.description}
                </CardDescription>
                <Button
                  variant="secondary"
                  className={`w-full mt-5 gap-2 group-hover:bg-primary group-hover:text-primary-foreground transition-colors`}
                >
                  Play Now <ChevronRight className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-8 text-xs text-muted-foreground/60 text-center"
      >
        Use hints during the game (Juz number, Makki/Madani) — each hint costs 3 points.
        Press "More Verse" to hear an extra ayah for 3 points.
      </motion.p>
    </div>
  );
}
