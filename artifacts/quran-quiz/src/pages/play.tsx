import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Check, X, Home as HomeIcon, RotateCw, ChevronRight, Volume2 } from "lucide-react";
import { getSurahs, getRandomAyahAudio, getRandomInt, getRandomItems, proxiedAudioUrl, type Surah } from "@/lib/quran-api";

type Question = {
  arabicText: string;
  correctSurahName: string;
  correctSurahNumber: number;
  choices: string[]; // 4 surah names, shuffled, one matches correctSurahName
  audioUrl: string;
};

const TOTAL_QUESTIONS = 10;
const MIN_REVEAL_MS = 900;     // minimum feedback time after answering
const MAX_REVEAL_MS = 6000;    // hard cap so long ayahs don't stall the quiz

/** Build an everyayah.com CDN url so fallback audio works even if the main API is down */
function fallbackAudioUrl(surah: number, ayah: number): string {
  const s = String(surah).padStart(3, "0");
  const a = String(ayah).padStart(3, "0");
  return `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`;
}

/** Offline fallback — used if API calls fail. 10 well-known ayahs. */
const FALLBACK_QUESTIONS: Omit<Question, "choices">[] = [
  { arabicText: "قُلْ هُوَ ٱللَّهُ أَحَدٌ", correctSurahName: "Al-Ikhlas", correctSurahNumber: 112, audioUrl: proxiedAudioUrl(fallbackAudioUrl(112, 1)) },
  { arabicText: "قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ", correctSurahName: "Al-Falaq", correctSurahNumber: 113, audioUrl: proxiedAudioUrl(fallbackAudioUrl(113, 1)) },
  { arabicText: "قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ", correctSurahName: "An-Nas", correctSurahNumber: 114, audioUrl: proxiedAudioUrl(fallbackAudioUrl(114, 1)) },
  { arabicText: "تَبَّتْ يَدَآ أَبِى لَهَبٍ وَتَبَّ", correctSurahName: "Al-Masad", correctSurahNumber: 111, audioUrl: proxiedAudioUrl(fallbackAudioUrl(111, 1)) },
  { arabicText: "إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ", correctSurahName: "Al-Kawthar", correctSurahNumber: 108, audioUrl: proxiedAudioUrl(fallbackAudioUrl(108, 1)) },
  { arabicText: "إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", correctSurahName: "An-Nasr", correctSurahNumber: 110, audioUrl: proxiedAudioUrl(fallbackAudioUrl(110, 1)) },
  { arabicText: "أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَٰبِ ٱلْفِيلِ", correctSurahName: "Al-Fil", correctSurahNumber: 105, audioUrl: proxiedAudioUrl(fallbackAudioUrl(105, 1)) },
  { arabicText: "لِإِيلَٰفِ قُرَيْشٍ", correctSurahName: "Quraysh", correctSurahNumber: 106, audioUrl: proxiedAudioUrl(fallbackAudioUrl(106, 1)) },
  { arabicText: "أَرَءَيْتَ ٱلَّذِى يُكَذِّبُ بِٱلدِّينِ", correctSurahName: "Al-Ma'un", correctSurahNumber: 107, audioUrl: proxiedAudioUrl(fallbackAudioUrl(107, 1)) },
  { arabicText: "وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ", correctSurahName: "Al-Humazah", correctSurahNumber: 104, audioUrl: proxiedAudioUrl(fallbackAudioUrl(104, 1)) },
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
        const ayah = await getRandomAyahAudio(s.number, ayahNum, "ar.alafasy");
        return {
          arabicText: ayah.text,
          correctSurahName: s.englishName,
          correctSurahNumber: s.number,
          choices: buildChoices(s.englishName, allNames),
          audioUrl: proxiedAudioUrl(ayah.audio),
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
  const [audioEnded, setAudioEnded] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const answerAtRef = useRef<number>(0);
  const minRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (minRevealTimerRef.current) clearTimeout(minRevealTimerRef.current);
      if (maxRevealTimerRef.current) clearTimeout(maxRevealTimerRef.current);
    };
  }, []);

  const current = questions[currentIdx];

  // Auto-play audio whenever the current question changes
  useEffect(() => {
    if (phase !== "playing" || !current) return;
    setAudioEnded(false);
    const a = audioRef.current;
    if (!a) return;
    a.src = current.audioUrl;
    a.currentTime = 0;
    // browsers may block autoplay until first user gesture; first gesture is "Start Quiz" on home
    a.play().catch(() => { /* silently ignore — user will see it's not playing */ });
  }, [currentIdx, phase, current]);

  const advance = () => {
    if (minRevealTimerRef.current) clearTimeout(minRevealTimerRef.current);
    if (maxRevealTimerRef.current) clearTimeout(maxRevealTimerRef.current);
    minRevealTimerRef.current = null;
    maxRevealTimerRef.current = null;

    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (currentIdx + 1 >= questions.length) {
      setPhase("done");
    } else {
      setCurrentIdx(i => i + 1);
      setSelected(null);
    }
  };

  const handleChoice = (choice: string) => {
    if (selected) return; // lock after first click
    setSelected(choice);
    answerAtRef.current = Date.now();
    const isCorrect = choice === current.correctSurahName;
    if (isCorrect) setScore(s => s + 1);

    // Hard cap — always move on by MAX_REVEAL_MS after the click
    maxRevealTimerRef.current = setTimeout(() => advance(), MAX_REVEAL_MS);

    // If audio already finished before they answered, advance after min reveal
    if (audioEnded) {
      minRevealTimerRef.current = setTimeout(() => advance(), MIN_REVEAL_MS);
    }
    // Otherwise: the audio onEnded handler will trigger advance() respecting min reveal
  };

  // When audio ends, if user already answered → advance after min reveal time has passed
  const handleAudioEnded = () => {
    setAudioPlaying(false);
    setAudioEnded(true);
    if (selected) {
      const elapsed = Date.now() - answerAtRef.current;
      const wait = Math.max(0, MIN_REVEAL_MS - elapsed);
      minRevealTimerRef.current = setTimeout(() => advance(), wait);
    }
  };

  const handleRestart = () => {
    setPhase("loading");
    setScore(0);
    setCurrentIdx(0);
    setSelected(null);
    setAudioEnded(false);
    buildQuestionsFromApi()
      .then(qs => { setQuestions(qs); setPhase("playing"); })
      .catch(() => {
        setQuestions(buildFallbackQuestions());
        setUsedFallback(true);
        setPhase("playing");
      });
  };

  const toggleAudio = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      a.play().catch(() => {});
    } else {
      a.pause();
    }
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
              <div className="flex items-center justify-center gap-2 mb-5">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Which surah is this ayah from?
                </p>
                <button
                  onClick={toggleAudio}
                  aria-label={audioPlaying ? "Pause recitation" : "Play recitation"}
                  className={`flex items-center justify-center w-7 h-7 rounded-full transition-colors ${
                    audioPlaying
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  <Volume2 className={`w-3.5 h-3.5 ${audioPlaying ? "animate-pulse" : ""}`} />
                </button>
              </div>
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

        {/* Hidden audio element — persists across question changes so recitation plays through feedback */}
        <audio
          ref={audioRef}
          preload="auto"
          onPlay={() => setAudioPlaying(true)}
          onPause={() => setAudioPlaying(false)}
          onEnded={handleAudioEnded}
          onError={() => { setAudioPlaying(false); setAudioEnded(true); }}
        />
      </div>
    </div>
  );
}
