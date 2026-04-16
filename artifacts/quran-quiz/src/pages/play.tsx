import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Check, X, Home as HomeIcon, RotateCw } from "lucide-react";
import { getSurahs, getAyahText, getRandomInt, getRandomItems, type Surah } from "@/lib/quran-api";

type Question = {
  arabicText: string;
  correctSurahName: string;
  correctSurahNumber: number;
  choices: string[]; // 4 surah names, shuffled, one matches correctSurahName
};

const TOTAL_QUESTIONS = 10;
const REVEAL_DELAY_MS = 1000;

/** Offline fallback — used if API calls fail. 10 well-known ayahs. */
const FALLBACK_QUESTIONS: Omit<Question, "choices">[] = [
  { arabicText: "قُلْ هُوَ ٱللَّهُ أَحَدٌ", correctSurahName: "Al-Ikhlas", correctSurahNumber: 112 },
  { arabicText: "قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ", correctSurahName: "Al-Falaq", correctSurahNumber: 113 },
  { arabicText: "قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ", correctSurahName: "An-Nas", correctSurahNumber: 114 },
  { arabicText: "تَبَّتْ يَدَآ أَبِى لَهَبٍ وَتَبَّ", correctSurahName: "Al-Masad", correctSurahNumber: 111 },
  { arabicText: "إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ", correctSurahName: "Al-Kawthar", correctSurahNumber: 108 },
  { arabicText: "إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", correctSurahName: "An-Nasr", correctSurahNumber: 110 },
  { arabicText: "أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَٰبِ ٱلْفِيلِ", correctSurahName: "Al-Fil", correctSurahNumber: 105 },
  { arabicText: "لِإِيلَٰفِ قُرَيْشٍ", correctSurahName: "Quraysh", correctSurahNumber: 106 },
  { arabicText: "أَرَءَيْتَ ٱلَّذِى يُكَذِّبُ بِٱلدِّينِ", correctSurahName: "Al-Ma'un", correctSurahNumber: 107 },
  { arabicText: "وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ", correctSurahName: "Al-Humazah", correctSurahNumber: 104 },
];

const FALLBACK_POOL = [
  "Al-Ikhlas", "Al-Falaq", "An-Nas", "Al-Masad", "Al-Kawthar", "An-Nasr",
  "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Humazah", "Al-Asr", "At-Takathur",
  "Al-Qari'ah", "Al-Adiyat", "Az-Zalzalah", "Al-Bayyinah", "Al-Qadr",
  "Al-Alaq", "At-Tin", "Ash-Sharh",
];

function buildChoices(correctName: string, distractorPool: string[]): string[] {
  const wrong = distractorPool.filter(n => n !== correctName);
  const picks = getRandomItems(wrong, 3);
  const all = [...picks, correctName];
  return all.sort(() => Math.random() - 0.5);
}

async function buildQuestionsFromApi(): Promise<Question[]> {
  const surahs = await getSurahs();
  const allNames = surahs.map(s => s.englishName);

  // Pick TOTAL_QUESTIONS random distinct surahs
  const picked: Surah[] = [];
  const usedIdx = new Set<number>();
  while (picked.length < TOTAL_QUESTIONS && usedIdx.size < surahs.length) {
    const i = getRandomInt(0, surahs.length - 1);
    if (usedIdx.has(i)) continue;
    usedIdx.add(i);
    picked.push(surahs[i]);
  }

  const results = await Promise.all(
    picked.map(async (s) => {
      const ayahNum = getRandomInt(1, Math.min(s.numberOfAyahs, 7)); // early ayahs tend to be shorter & more recognizable
      try {
        const ayah = await getAyahText(s.number, ayahNum);
        return {
          arabicText: ayah.text,
          correctSurahName: s.englishName,
          correctSurahNumber: s.number,
          choices: buildChoices(s.englishName, allNames),
        } as Question;
      } catch {
        return null;
      }
    })
  );

  const valid = results.filter((q): q is Question => q !== null);
  if (valid.length < 5) throw new Error("Not enough ayahs loaded");
  return valid.slice(0, TOTAL_QUESTIONS);
}

function buildFallbackQuestions(): Question[] {
  return FALLBACK_QUESTIONS.map(q => ({
    ...q,
    choices: buildChoices(q.correctSurahName, FALLBACK_POOL),
  })).sort(() => Math.random() - 0.5);
}

export default function Play() {
  const [, setLocation] = useLocation();
  const [phase, setPhase] = useState<"loading" | "playing" | "done" | "error">("loading");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    buildQuestionsFromApi()
      .then(qs => {
        if (cancelled) return;
        setQuestions(qs);
        setPhase("playing");
      })
      .catch(() => {
        if (cancelled) return;
        setQuestions(buildFallbackQuestions());
        setUsedFallback(true);
        setPhase("playing");
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, []);

  const current = questions[currentIdx];

  const handleChoice = (choice: string) => {
    if (selected) return; // lock after first click
    setSelected(choice);
    const isCorrect = choice === current.correctSurahName;
    if (isCorrect) setScore(s => s + 1);

    advanceTimer.current = setTimeout(() => {
      if (currentIdx + 1 >= questions.length) {
        setPhase("done");
      } else {
        setCurrentIdx(i => i + 1);
        setSelected(null);
      }
    }, REVEAL_DELAY_MS);
  };

  const handleRestart = () => {
    setPhase("loading");
    setScore(0);
    setCurrentIdx(0);
    setSelected(null);
    buildQuestionsFromApi()
      .then(qs => { setQuestions(qs); setPhase("playing"); })
      .catch(() => {
        setQuestions(buildFallbackQuestions());
        setUsedFallback(true);
        setPhase("playing");
      });
  };

  // ─── Loading ─────────────────────────────────────────────────────────────
  if (phase === "loading") {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 gap-3 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <p className="text-sm">Loading quiz…</p>
      </div>
    );
  }

  // ─── Done screen ─────────────────────────────────────────────────────────
  if (phase === "done") {
    const pct = Math.round((score / questions.length) * 100);
    const emoji = pct === 100 ? "🌟" : pct >= 70 ? "🎉" : pct >= 40 ? "💪" : "📖";
    const msg = pct === 100 ? "Perfect! MashAllah!" : pct >= 70 ? "Great job!" : pct >= 40 ? "Keep practicing!" : "Don't give up!";

    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center"
        >
          <div className="text-6xl mb-4">{emoji}</div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-2">{msg}</h1>
          <p className="text-lg text-muted-foreground mb-8">
            You scored <span className="text-primary font-bold text-2xl">{score}</span>
            <span className="text-muted-foreground"> / {questions.length}</span>
          </p>

          <div className="flex flex-col gap-3">
            <button
              onClick={handleRestart}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-primary text-primary-foreground font-semibold text-base shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-[0.98] transition-all"
            >
              <RotateCw className="w-4 h-4" />
              Play Again
            </button>
            <button
              onClick={() => setLocation("/")}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full border border-border text-foreground font-medium text-base hover:bg-muted/50 active:scale-[0.98] transition-all"
            >
              <HomeIcon className="w-4 h-4" />
              Home
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─── Playing screen ──────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col px-4 sm:px-6 py-6 sm:py-10">
      <div className="w-full max-w-2xl mx-auto flex flex-col flex-1">

        {/* Top bar: progress + score */}
        <div className="flex items-center justify-between mb-5">
          <span className="text-sm font-medium text-muted-foreground">
            Question <span className="text-foreground font-bold">{currentIdx + 1}</span> of {questions.length}
          </span>
          <span className="text-sm font-semibold px-3 py-1 rounded-full bg-primary/10 text-primary">
            Score: {score}
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden mb-6 sm:mb-10">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={false}
            animate={{ width: `${((currentIdx + (selected ? 1 : 0)) / questions.length) * 100}%` }}
            transition={{ type: "spring", stiffness: 200, damping: 30 }}
          />
        </div>

        {/* Fallback notice */}
        {usedFallback && currentIdx === 0 && (
          <p className="text-xs text-amber-600 dark:text-amber-400 text-center mb-4">
            Offline mode — using sample questions
          </p>
        )}

        {/* Ayah card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIdx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="flex-1 flex flex-col"
          >
            <div className="bg-card border border-border rounded-2xl px-5 py-8 sm:py-10 mb-6 sm:mb-8">
              <p className="text-xs uppercase tracking-wider text-muted-foreground text-center mb-5">
                Which surah is this ayah from?
              </p>
              <p
                dir="rtl"
                lang="ar"
                className="text-3xl sm:text-4xl leading-[2.2] text-foreground text-center font-arabic"
              >
                {current.arabicText}
              </p>
            </div>

            {/* Choices */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {current.choices.map((choice) => {
                const isCorrect = choice === current.correctSurahName;
                const isSelected = selected === choice;
                const revealed = selected !== null;

                let style = "border-border hover:border-primary hover:bg-primary/5 bg-card text-foreground";
                let icon = null;
                if (revealed) {
                  if (isCorrect) {
                    style = "border-primary bg-primary text-primary-foreground";
                    icon = <Check className="w-5 h-5" />;
                  } else if (isSelected) {
                    style = "border-red-500 bg-red-500 text-white";
                    icon = <X className="w-5 h-5" />;
                  } else {
                    style = "border-border/50 bg-muted/20 text-muted-foreground opacity-60";
                  }
                }

                return (
                  <button
                    key={choice}
                    onClick={() => handleChoice(choice)}
                    disabled={revealed}
                    className={`w-full px-5 py-4 rounded-xl border-2 font-semibold text-base flex items-center justify-between gap-3 transition-all active:scale-[0.98] disabled:cursor-not-allowed ${style}`}
                  >
                    <span className="text-left">{choice}</span>
                    {icon}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
