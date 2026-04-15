import { useEffect, useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Pause, Volume2, ChevronRight, Trophy, RotateCcw,
  Loader2, Zap, BookOpen, HelpCircle, Music2,
} from "lucide-react";
import {
  getSurahs, getRandomAyahAudio, getAyahText, proxiedAudioUrl,
  RECITERS, type Surah,
} from "@/lib/quran-api";
import { useXP } from "@/hooks/useXP";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// ─── Static knowledge bases ────────────────────────────────────────────────

const STORY_QUESTIONS = [
  {
    question: "Which surah tells the story of the People of the Cave (Ashab Al-Kahf)?",
    correctNum: 18,
    distractors: [17, 21, 36],
    explanation: "Surah Al-Kahf (18) contains the famous story of young believers who slept in a cave for 309 years to protect their faith.",
  },
  {
    question: "Which surah is named after a prophet and tells his entire life story?",
    correctNum: 12,
    distractors: [11, 21, 71],
    explanation: "Surah Yusuf (12) is unique — the entire surah narrates the story of Prophet Yusuf (Joseph). Allah called it 'the best of stories.'",
  },
  {
    question: "Which surah tells the story of the Army of the Elephant (Abraha's forces)?",
    correctNum: 105,
    distractors: [85, 89, 90],
    explanation: "Surah Al-Fil (105) tells of the army that came to destroy the Ka'bah and was destroyed by birds carrying stones.",
  },
  {
    question: "Which surah tells the story of Dhul-Qarnayn and the wall against Ya'juj and Ma'juj?",
    correctNum: 18,
    distractors: [27, 34, 38],
    explanation: "Surah Al-Kahf contains three major stories: the Cave, Prophet Musa & Khidr, and Dhul-Qarnayn building the great wall.",
  },
  {
    question: "Which surah tells the story of Qarun (Korah), the man swallowed by the earth?",
    correctNum: 28,
    distractors: [11, 7, 26],
    explanation: "Surah Al-Qasas (28) tells of Qarun, who was given immense treasure but was arrogant — so Allah caused the earth to swallow him.",
  },
  {
    question: "Which surah is named after and dedicated to Prophet Nuh (Noah)?",
    correctNum: 71,
    distractors: [11, 21, 7],
    explanation: "Surah Nuh (71) is entirely about Noah's long da'wah to his people over 950 years before the flood.",
  },
  {
    question: "Which surah describes the People of the Ditch (Ashab Al-Ukhdud) who burned believers?",
    correctNum: 85,
    distractors: [90, 91, 84],
    explanation: "Surah Al-Buruj (85) describes the tyrannical people who burned the believers in a ditch because of their faith.",
  },
  {
    question: "Which surah tells the story of Maryam (Mary) and the miraculous birth of Isa (Jesus)?",
    correctNum: 19,
    distractors: [3, 21, 66],
    explanation: "Surah Maryam (19) is named after Mary and tells her story in detail, including the birth of Prophet Isa.",
  },
  {
    question: "Which surah tells the story of Prophet Sulayman (Solomon) and the Queen of Sheba?",
    correctNum: 27,
    distractors: [34, 38, 21],
    explanation: "Surah An-Naml (27) tells of Sulayman's kingdom, the hoopoe bird, and the Queen of Saba (Sheba) embracing Islam.",
  },
  {
    question: "Which surah begins with the Night Journey (Isra) of the Prophet from Makkah to Jerusalem?",
    correctNum: 17,
    distractors: [53, 81, 93],
    explanation: "Surah Al-Isra (17) opens with the miraculous Night Journey. The Mi'raj (ascension) is also referenced in Surah An-Najm.",
  },
  {
    question: "Which surah tells the story of the man who owned two gardens and was ungrateful?",
    correctNum: 18,
    distractors: [36, 50, 56],
    explanation: "Surah Al-Kahf tells of the man with two lush gardens who denied the Hereafter — his gardens were destroyed as a warning.",
  },
  {
    question: "Which surah tells the story of Prophet Ibrahim (Abraham) destroying the idols?",
    correctNum: 21,
    distractors: [14, 60, 37],
    explanation: "Surah Al-Anbiya (21) tells of Ibrahim destroying his people's idols, being thrown into the fire, and being saved by Allah.",
  },
];

const RHYME_QUESTIONS = [
  {
    surahNum: 1,
    surahName: "Al-Fatiha",
    ending: "-eem (ـيم)",
    others: ["-aq (ـق)", "-ar (ـر)", "-un (ـن)"],
    explanation: "All 7 ayahs of Al-Fatiha end with the 'eem' sound: الرَّحِيمِ، الْمُسْتَقِيمَ، الضَّالِّينَ — a perfect rhyme scheme.",
  },
  {
    surahNum: 112,
    surahName: "Al-Ikhlas",
    ending: "-ad (ـد)",
    others: ["-eem (ـيم)", "-ar (ـر)", "-un (ـن)"],
    explanation: "Al-Ikhlas ayahs end with 'ad': أَحَد، الصَّمَد، وَلَد — three of the four ayahs share this rhyme.",
  },
  {
    surahNum: 113,
    surahName: "Al-Falaq",
    ending: "-aq (ـق)",
    others: ["-ad (ـد)", "-ar (ـر)", "-eel (ـيل)"],
    explanation: "Al-Falaq ends in 'aq': الْفَلَق، غَسَق، عُقَد — the surah of seeking refuge from darkness.",
  },
  {
    surahNum: 93,
    surahName: "Ad-Duha",
    ending: "-aa (ـى / alif maqsura)",
    others: ["-ar (ـر)", "-eem (ـيم)", "-aq (ـق)"],
    explanation: "Ad-Duha ends with a long 'aa' sound (alif maqsura): الضُّحَى، سَجَى، آوَى، هَدَى — a flowing, hopeful sound.",
  },
  {
    surahNum: 108,
    surahName: "Al-Kawthar",
    ending: "-ar (ـر)",
    others: ["-eem (ـيم)", "-un (ـن)", "-aq (ـق)"],
    explanation: "Al-Kawthar ends in 'ar': الْكَوْثَر، وَانْحَر، الْأَبْتَر — the shortest surah in the Quran with 3 ayahs.",
  },
  {
    surahNum: 94,
    surahName: "Ash-Sharh (Al-Inshirah)",
    ending: "-ak (ـك) — the 'kaaf' sound",
    others: ["-eel (ـيل)", "-ar (ـر)", "-un (ـن)"],
    explanation: "Ash-Sharh ends with kaaf (your / ك): صَدْرَك، وِزْرَك، ذِكْرَك، يُسْراً — addressing the Prophet directly.",
  },
  {
    surahNum: 105,
    surahName: "Al-Fil",
    ending: "-eel (ـيل)",
    others: ["-ar (ـر)", "-eem (ـيم)", "-un (ـن)"],
    explanation: "Al-Fil ends in 'eel': الْفِيل، تَضْلِيل، مَأْكُول — the story of the elephant army told in 5 vivid ayahs.",
  },
  {
    surahNum: 111,
    surahName: "Al-Masad (Al-Lahab)",
    ending: "-ab (ـب)",
    others: ["-ar (ـر)", "-eel (ـيل)", "-aq (ـق)"],
    explanation: "Al-Masad ends with 'ab': لَهَب، كَسَب، الْحَطَب، مَسَد — the surah about Abu Lahab, who opposed Islam.",
  },
];

// ─── Types ─────────────────────────────────────────────────────────────────

type QType = "reciter_guess" | "surah_story" | "finish_ayah" | "revelation_type" | "rhyme_pattern";

interface TriviaQ {
  type: QType;
  text: string;
  arabicSnippet?: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  audioUrl?: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const TYPE_LABELS: Record<QType, { label: string; icon: string; color: string }> = {
  reciter_guess:   { label: "Guess the Reciter", icon: "🎧", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  surah_story:     { label: "Surah Stories",     icon: "📖", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  finish_ayah:     { label: "Finish the Ayah",   icon: "✍️", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
  revelation_type: { label: "Meccan or Medinan", icon: "🕌", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  rhyme_pattern:   { label: "Ayah Endings",      icon: "🎵", color: "bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/20" },
};

const TOTAL_QUESTIONS = 10;

// ─── Main Component ────────────────────────────────────────────────────────

export default function Trivia() {
  const [, setLocation] = useLocation();
  const { addXP } = useXP();

  const [phase, setPhase] = useState<"intro" | "loading" | "playing" | "done">("intro");
  const [questions, setQuestions] = useState<TriviaQ[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentQ = questions[qIdx] ?? null;
  const answered = selected !== null;

  // ── Generate all questions ─────────────────────────────────────────────

  const generateQuestions = useCallback(async () => {
    setPhase("loading");
    setLoadError(null);
    try {
      const surahs = await getSurahs();
      const qs: TriviaQ[] = [];

      // 1. Surah story questions (3)
      const storyPool = shuffle(STORY_QUESTIONS).slice(0, 3);
      for (const sq of storyPool) {
        const correct = surahs.find(s => s.number === sq.correctNum);
        if (!correct) continue;
        const dNums = sq.distractors.slice();
        const distractors = shuffle(dNums.map(n => surahs.find(s => s.number === n)).filter((s): s is Surah => !!s));
        const opts = shuffle([correct, ...distractors.slice(0, 3)]);
        const correctIdx = opts.indexOf(correct);
        qs.push({
          type: "surah_story",
          text: sq.question,
          options: opts.map(s => `${s.englishName} · ${s.name}`),
          correctIdx,
          explanation: sq.explanation,
        });
      }

      // 2. Revelation type questions (2)
      const namedSurahs = shuffle(surahs.filter(s => s.number >= 2 && s.number <= 70)).slice(0, 2);
      for (const surah of namedSurahs) {
        const isMeccan = surah.revelationType === "Meccan";
        const opts = ["Meccan 🕌", "Medinan 🕌"];
        qs.push({
          type: "revelation_type",
          text: `Was Surah ${surah.englishName} (${surah.name}) revealed in Mecca or Medina?`,
          options: opts,
          correctIdx: isMeccan ? 0 : 1,
          explanation: `Surah ${surah.englishName} is ${surah.revelationType} — revealed in ${isMeccan ? "Makkah" : "Madinah"}. It has ${surah.numberOfAyahs} ayahs.`,
        });
      }

      // 3. Rhyme pattern questions (2)
      const rhymePool = shuffle(RHYME_QUESTIONS).slice(0, 2);
      for (const rq of rhymePool) {
        const wrongOpts = shuffle(rq.others).slice(0, 3);
        const allOpts = shuffle([rq.ending, ...wrongOpts]);
        qs.push({
          type: "rhyme_pattern",
          text: `All ayahs in Surah ${rq.surahName} end with which sound?`,
          options: allOpts,
          correctIdx: allOpts.indexOf(rq.ending),
          explanation: rq.explanation,
        });
      }

      // 4. Finish the ayah (2)
      const juz30 = surahs.filter(s => s.number >= 78 && s.number <= 114 && s.numberOfAyahs >= 4);
      let finishCount = 0;
      for (const surah of shuffle(juz30)) {
        if (finishCount >= 2) break;
        try {
          const count = Math.min(surah.numberOfAyahs, 5);
          const texts = await Promise.all(
            Array.from({ length: count }, (_, i) => getAyahText(surah.number, i + 1))
          );
          const cleanTexts = texts.map(t => t.text.trim()).filter(t => t.split(/\s+/).length >= 4);
          if (cleanTexts.length < 3) continue;
          const targetIdx = Math.floor(Math.random() * cleanTexts.length);
          const targetText = cleanTexts[targetIdx];
          const words = targetText.split(/\s+/);
          const cut = Math.ceil(words.length * 0.55);
          const prompt = words.slice(0, cut).join(" ");
          // Each option = the tail of a different ayah
          const optTexts = cleanTexts.map(t => {
            const ws = t.split(/\s+/);
            return ws.slice(Math.ceil(ws.length * 0.55)).join(" ");
          });
          const unique = [...new Set(optTexts)];
          if (unique.length < 2) continue;
          const correctTail = optTexts[targetIdx];
          const wrongTails = shuffle(unique.filter(o => o !== correctTail)).slice(0, 3);
          const allOpts = shuffle([correctTail, ...wrongTails]);
          qs.push({
            type: "finish_ayah",
            text: "Complete this ayah:",
            arabicSnippet: prompt + " …",
            options: allOpts,
            correctIdx: allOpts.indexOf(correctTail),
            explanation: `The full ayah: "${targetText}" — Surah ${surah.englishName}, Ayah ${targetIdx + 1}.`,
          });
          finishCount++;
        } catch { /* skip this surah */ }
      }

      // 5. Reciter guess (up to 2; fetch audio last since it's slowest)
      const reciterPool = shuffle(RECITERS);
      let reciterCount = 0;
      for (const reciter of reciterPool) {
        if (reciterCount >= 2) break;
        const surahNum = pick([78, 79, 80, 81, 82, 84, 86, 87, 88, 89, 91, 92, 93, 94]);
        try {
          const data = await getRandomAyahAudio(surahNum, 1, reciter.id);
          if (!data?.audio) continue;
          const others = shuffle(RECITERS.filter(r => r.id !== reciter.id)).slice(0, 3);
          const allOpts = shuffle([reciter.name, ...others.map(r => r.name)]);
          qs.push({
            type: "reciter_guess",
            text: "Listen to the recitation — which reciter is this?",
            options: allOpts,
            correctIdx: allOpts.indexOf(reciter.name),
            explanation: `This was ${reciter.name} reciting Surah ${surahNum}, Ayah 1.`,
            audioUrl: proxiedAudioUrl(data.audio),
          });
          reciterCount++;
        } catch { /* skip */ }
      }

      const finalQs = shuffle(qs).slice(0, TOTAL_QUESTIONS);
      if (finalQs.length < 3) {
        setLoadError("Couldn't load enough questions. Check your connection and try again.");
        setPhase("intro");
        return;
      }
      setQuestions(finalQs);
      setQIdx(0);
      setScore(0);
      setSelected(null);
      setPhase("playing");
    } catch (err) {
      setLoadError("Failed to load questions. Please try again.");
      setPhase("intro");
    }
  }, []);

  // ── Audio ──────────────────────────────────────────────────────────────

  const playAudio = () => {
    if (!currentQ?.audioUrl) return;
    if (!audioRef.current) audioRef.current = new Audio();
    audioRef.current.src = currentQ.audioUrl;
    audioRef.current.onplay  = () => setIsPlaying(true);
    audioRef.current.onended = () => setIsPlaying(false);
    audioRef.current.onpause = () => setIsPlaying(false);
    audioRef.current.play().catch(() => {});
  };

  const pauseAudio = () => { audioRef.current?.pause(); };

  // Auto-play when a reciter question appears
  useEffect(() => {
    if (currentQ?.type === "reciter_guess" && currentQ.audioUrl) {
      setTimeout(playAudio, 400);
    }
    return () => { audioRef.current?.pause(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIdx, questions]);

  // ── Answer ─────────────────────────────────────────────────────────────

  const handleAnswer = (idx: number) => {
    if (answered) return;
    setSelected(idx);
    if (idx === currentQ?.correctIdx) setScore(s => s + 1);
    audioRef.current?.pause();
    setIsPlaying(false);
  };

  const handleNext = () => {
    if (qIdx + 1 >= questions.length) {
      const finalScore = selected === currentQ?.correctIdx ? score + 1 : score;
      addXP(finalScore * 10);
      setPhase("done");
    } else {
      setSelected(null);
      setIsPlaying(false);
      setQIdx(i => i + 1);
    }
  };

  const handleRestart = () => {
    audioRef.current?.pause();
    setPhase("intro");
    setQuestions([]);
    setQIdx(0);
    setScore(0);
    setSelected(null);
  };

  // ── Render ─────────────────────────────────────────────────────────────

  if (phase === "intro") {
    return (
      <div className="flex flex-col items-center justify-center flex-1 px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full space-y-8 text-center"
        >
          <div className="space-y-3">
            <div className="text-6xl">🧠</div>
            <h1 className="text-3xl font-bold tracking-tight">Quran Trivia</h1>
            <p className="text-muted-foreground text-base">
              Test your Quran knowledge across 5 different challenge types — stories, reciters, ayah endings, and more.
            </p>
          </div>

          {/* Question types preview */}
          <div className="grid grid-cols-1 gap-2 text-left">
            {(Object.entries(TYPE_LABELS) as [QType, typeof TYPE_LABELS[QType]][]).map(([, info]) => (
              <div key={info.label} className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${info.color}`}>
                <span className="text-xl">{info.icon}</span>
                {info.label}
              </div>
            ))}
          </div>

          {loadError && (
            <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 rounded-xl px-4 py-3">
              {loadError}
            </p>
          )}

          <button
            onClick={generateQuestions}
            className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-bold text-lg shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-95 transition-all"
          >
            Start Trivia — {TOTAL_QUESTIONS} Questions
          </button>

          <p className="text-xs text-muted-foreground">Earn 10 XP per correct answer</p>
        </motion.div>
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center justify-center flex-1 gap-4 px-4">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <div className="text-center space-y-1">
          <p className="font-semibold">Preparing your quiz…</p>
          <p className="text-sm text-muted-foreground">Fetching audio and ayahs from the Quran API</p>
        </div>
      </div>
    );
  }

  if (phase === "done") {
    const pct = Math.round((score / questions.length) * 100);
    const emoji = pct === 100 ? "🏆" : pct >= 80 ? "🌟" : pct >= 50 ? "💪" : "📚";
    const msg   = pct === 100 ? "Perfect score! MashAllah!" : pct >= 80 ? "Excellent knowledge!" : pct >= 50 ? "Good effort — keep learning!" : "Keep studying — you'll improve!";
    return (
      <div className="flex flex-col items-center justify-center flex-1 px-4 py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full space-y-6 text-center"
        >
          <div className="text-7xl">{emoji}</div>
          <div className="space-y-1">
            <h2 className="text-3xl font-bold">{score} / {questions.length}</h2>
            <p className="text-muted-foreground">{msg}</p>
          </div>

          {/* Score ring */}
          <div className="flex justify-center">
            <div className="relative w-32 h-32">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/20" />
                <motion.circle
                  cx="50" cy="50" r="42" fill="none"
                  stroke="currentColor" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 42}`}
                  strokeDashoffset={`${2 * Math.PI * 42 * (1 - pct / 100)}`}
                  className="text-primary"
                  initial={{ strokeDashoffset: `${2 * Math.PI * 42}` }}
                  animate={{ strokeDashoffset: `${2 * Math.PI * 42 * (1 - pct / 100)}` }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{pct}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-sm font-semibold text-primary">
            <Zap className="w-4 h-4" />
            +{score * 10} XP earned
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleRestart}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border border-border hover:border-primary/40 font-semibold text-sm transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
            <button
              onClick={() => setLocation("/learn")}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
            >
              <BookOpen className="w-4 h-4" />
              Back to Learn
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ── Playing ──────────────────────────────────────────────────────────────

  if (!currentQ) return null;
  const typeInfo = TYPE_LABELS[currentQ.type];
  const progress = (qIdx / questions.length) * 100;

  return (
    <div className="flex flex-col flex-1 max-w-2xl mx-auto w-full px-4 py-6 gap-5">

      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Question {qIdx + 1} of {questions.length}</span>
          <span className="font-semibold text-foreground">{score} correct</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2">
          <motion.div
            className="bg-primary rounded-full h-2"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {/* Question card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={qIdx}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25 }}
          className="bg-card border border-border/50 rounded-2xl p-6 shadow-sm space-y-5"
        >
          {/* Question type badge */}
          <div className={`inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full border ${typeInfo.color}`}>
            <span>{typeInfo.icon}</span>
            {typeInfo.label}
          </div>

          {/* Question text */}
          <p className="text-base font-semibold leading-snug">{currentQ.text}</p>

          {/* Arabic snippet for finish_ayah */}
          {currentQ.arabicSnippet && (
            <div className="bg-muted/30 border border-border/40 rounded-xl px-5 py-4 text-right">
              <p
                dir="rtl"
                lang="ar"
                className="text-2xl leading-loose text-primary"
                style={{ fontFamily: "'Amiri', 'Scheherazade New', serif" }}
              >
                {currentQ.arabicSnippet}
              </p>
            </div>
          )}

          {/* Audio player for reciter_guess */}
          {currentQ.type === "reciter_guess" && currentQ.audioUrl && (
            <div className="flex items-center gap-3 bg-muted/20 border border-border/40 rounded-xl px-4 py-3">
              <button
                onClick={isPlaying ? pauseAudio : playAudio}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground font-semibold text-sm shadow hover:bg-primary/90 transition-all"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? "Pause" : "Play Recitation"}
              </button>
              {isPlaying && (
                <span className="text-xs text-muted-foreground animate-pulse flex items-center gap-1">
                  <Music2 className="w-3 h-3" />
                  Playing…
                </span>
              )}
            </div>
          )}

          {/* Answer options */}
          <div className="grid gap-2">
            {currentQ.options.map((opt, idx) => {
              const isCorrect = idx === currentQ.correctIdx;
              const isSelected = idx === selected;
              let style = "border-border/50 bg-muted/10 hover:border-primary/40 hover:bg-primary/5 text-foreground";
              if (answered) {
                if (isCorrect)        style = "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
                else if (isSelected)  style = "border-red-400/50 bg-red-500/10 text-red-600 dark:text-red-400";
                else                  style = "border-border/30 bg-muted/5 text-muted-foreground opacity-60";
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleAnswer(idx)}
                  disabled={answered}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all ${style} ${!answered ? "active:scale-[0.98]" : ""}`}
                >
                  <span className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full border flex-shrink-0 flex items-center justify-center text-xs font-bold
                      ${answered && isCorrect ? "bg-emerald-500 border-emerald-500 text-white" : "border-current"}`}>
                      {answered && isCorrect ? "✓" : answered && isSelected ? "✗" : String.fromCharCode(65 + idx)}
                    </span>
                    {/* Arabic options for finish_ayah */}
                    {currentQ.type === "finish_ayah" ? (
                      <span dir="rtl" lang="ar" style={{ fontFamily: "'Amiri', 'Scheherazade New', serif" }} className="text-xl leading-loose">
                        {opt}
                      </span>
                    ) : (
                      <span>{opt}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Explanation after answering */}
          <AnimatePresence>
            {answered && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-xl px-4 py-3 border text-sm space-y-1
                  ${selected === currentQ.correctIdx
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted/30 border-border/50 text-muted-foreground"}`}
              >
                <p className="font-semibold">
                  {selected === currentQ.correctIdx ? "✅ Correct!" : `❌ The correct answer was: ${currentQ.options[currentQ.correctIdx]}`}
                </p>
                <p className="text-xs leading-relaxed opacity-90">{currentQ.explanation}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>

      {/* Next button */}
      {answered && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <button
            onClick={handleNext}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-primary text-primary-foreground font-bold text-base shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-95 transition-all"
          >
            {qIdx + 1 >= questions.length ? "See Results" : "Next Question"}
            <ChevronRight className="w-5 h-5" />
          </button>
        </motion.div>
      )}
    </div>
  );
}
