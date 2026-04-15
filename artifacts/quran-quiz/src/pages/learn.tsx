import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  Play, Pause, SkipForward, SkipBack, ChevronRight,
  BookOpen, Mic2, CheckCircle2, Circle, Loader2, Volume2, Square, GraduationCap,
} from "lucide-react";
import {
  getSurahs, getAyahText, getAyahTranslation, getRandomAyahAudio, proxiedAudioUrl,
  type Surah,
} from "@/lib/quran-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Level = "beginner" | "intermediate" | "advanced";

const LEVEL_KEY = "quranquiz_level";
const LEARN_DONE_KEY = "quranquiz_learn_done_";

// Ordered learning path: shortest/simplest surahs first
const BEGINNER_SURAHS    = [108, 110, 103, 112, 106, 97, 113, 105, 111, 114, 109, 107, 102, 99, 95, 94, 98];
const INTERMEDIATE_SURAHS = [96, 93, 92, 91, 90, 88, 87, 86, 85, 84, 83, 82, 81, 80, 79, 78, 89];
const ALL_SHORT_SURAHS    = [...BEGINNER_SURAHS, ...INTERMEDIATE_SURAHS];

// Recommended reciters for learning/memorization
const LEARNING_RECITERS = [
  {
    id: "ar.husary",
    name: "Mahmoud Khalil Al-Husary",
    style: "Muallim — Teaching Edition",
    emoji: "🎓",
    note: "Slow, clear, with pauses. The #1 choice for memorization and learning tajweed.",
    badge: "Best for Beginners",
    badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  {
    id: "ar.minshawi",
    name: "Mohamed Siddiq Al-Minshawi",
    style: "Murattal",
    emoji: "📿",
    note: "Measured, warm pace. Beautiful pronunciation — perfect for revision and listening.",
    badge: "Great for Revision",
    badgeColor: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  {
    id: "ar.abdulbasitmurattal",
    name: "Abdul Basit Abd us-Samad",
    style: "Murattal",
    emoji: "✨",
    note: "Classic, soul-touching recitation. Widely used for deep listening and understanding.",
    badge: "Classic Choice",
    badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  {
    id: "ar.abdurrahmaansudais",
    name: "Abdur-Rahman As-Sudais",
    style: "Murattal",
    emoji: "🕌",
    note: "Imam of Masjid Al-Haram. Clear, motivating, widely recognized worldwide.",
    badge: "Most Recognized",
    badgeColor: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
];

const BEGINNER_TIPS = [
  { emoji: "👨‍🏫", title: "Learn with a Teacher (Ustadh)", text: "The best way to learn the Quran is always with a qualified teacher (ustadh). A teacher will correct your pronunciation in ways an app cannot. Look for a local masjid or an online Quran teacher." },
  { emoji: "🔤", title: "Start with the Arabic Alphabet", text: "If you cannot read Arabic yet, begin by learning the Arabic letters (Alif, Ba, Ta…). This foundation is essential. Many mosques offer free Qaida/Noorani Qaida classes." },
  { emoji: "🎧", title: "Listen Before You Memorize", text: "Listen to a surah many times before trying to memorize it. Your ears need to hear the correct sounds first. Use the slow teaching recitation of Husary." },
  { emoji: "🔁", title: "Repeat Out Loud", text: "Repeat each ayah out loud after the reciter — don't just listen passively. Repetition builds muscle memory. Aim for 5–10 repetitions per ayah." },
  { emoji: "📖", title: "Start with Short Surahs", text: "Begin with the shortest surahs of Juz 30: Al-Ikhlas, Al-Kauthar, An-Nasr. Master these before moving to longer ones." },
  { emoji: "🌙", title: "Consistency Over Intensity", text: "15 minutes every day beats 2 hours once a week. Set a daily time — after Fajr is traditionally the best time for memorization." },
];

function getTodaySurahNum(level: Level): number {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000
  );
  if (level === "beginner") return BEGINNER_SURAHS[dayOfYear % BEGINNER_SURAHS.length];
  if (level === "intermediate") return ALL_SHORT_SURAHS[dayOfYear % ALL_SHORT_SURAHS.length];
  return ALL_SHORT_SURAHS[dayOfYear % ALL_SHORT_SURAHS.length];
}

function getDailyKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function Learn() {
  const [, setLocation] = useLocation();

  // Level
  const [level, setLevel] = useState<Level | null>(null);
  const [showLevelPicker, setShowLevelPicker] = useState(false);

  // Surah data
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [todaySurah, setTodaySurah] = useState<Surah | null>(null);
  const todaySurahRef = useRef<Surah | null>(null); // stable ref for async callbacks
  const [currentAyah, setCurrentAyah] = useState(1);
  const currentAyahRef = useRef(1); // kept in sync so bismillah onEnded always has the correct ayah
  const [arabicText, setArabicText] = useState<string | null>(null);
  const [arabicLoading, setArabicLoading] = useState(false);
  const [translation, setTranslation] = useState<string | null>(null);
  const [translationLoading, setTranslationLoading] = useState(false);

  // Audio
  const [selectedReciter, setSelectedReciter] = useState("ar.husary");
  const selectedReciterRef = useRef("ar.husary"); // stable ref for async callbacks
  const [audioLoading, setAudioLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bismillahRef = useRef<HTMLAudioElement | null>(null);

  // Word-by-word highlighting
  const [words, setWords] = useState<string[]>([]);
  const [currentWordIdx, setCurrentWordIdx] = useState(-1);
  const [playingBismillah, setPlayingBismillah] = useState(false);
  const [bismillahLoading, setBismillahLoading] = useState(false);
  // Refs read directly inside event handlers to avoid stale-closure issues
  const wordsRef = useRef<string[]>([]);
  const wordThresholdsRef = useRef<number[]>([]);
  const audioDurationRef = useRef<number>(0); // cached when loadedmetadata fires

  // Recitation checking
  // grade 0 = correct, 1 = close (small mistake), 2 = wrong/missing
  type RecitationWord = { word: string; grade: 0 | 1 | 2 };
  const [isRecording, setIsRecording] = useState(false);
  const [recitationResult, setRecitationResult] = useState<RecitationWord[] | null>(null);
  const [recitationScore, setRecitationScore] = useState<number | null>(null);
  const [recitationError, setRecitationError] = useState<string | null>(null);
  const [liveGrades, setLiveGrades] = useState<(0 | 1 | 2)[]>([]); // real-time per-word grades
  const [interimText, setInterimText] = useState(""); // what the mic is currently hearing
  const finalTranscriptRef = useRef(""); // accumulated final segments
  const recognitionRef = useRef<any>(null);

  // Full-surah player (Step 4)
  const [isSurahPlaying, setIsSurahPlaying] = useState(false);
  const [surahPlayIdx, setSurahPlayIdx] = useState(0);
  const [surahPlayDone, setSurahPlayDone] = useState(false);
  const surahAudioRef = useRef<HTMLAudioElement | null>(null);
  const surahPlayIdxRef = useRef(0);
  const isSurahPlayingRef = useRef(false);

  // Step completion
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  // Load level from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(LEVEL_KEY) as Level | null;
    if (saved) {
      setLevel(saved);
    } else {
      setShowLevelPicker(true);
    }
  }, []);

  // Load surahs
  useEffect(() => {
    getSurahs().then(setSurahs).catch(() => {});
  }, []);

  // Set today's surah when level + surahs ready
  useEffect(() => {
    if (!level || surahs.length === 0) return;
    const num = getTodaySurahNum(level);
    const surah = surahs.find(s => s.number === num) ?? null;
    setTodaySurah(surah);
    todaySurahRef.current = surah;
    setCurrentAyah(1);
  }, [level, surahs]);

  // Keep selectedReciterRef in sync
  useEffect(() => { selectedReciterRef.current = selectedReciter; }, [selectedReciter]);

  // Split Arabic text into individual words, stripping Bismillah prefix that the
  // alquran.cloud API prepends to the first ayah of every surah (except Al-Fatiha
  // where ayah 1 IS the Bismillah, and At-Tawbah which has no Bismillah at all).
  useEffect(() => {
    if (arabicText && todaySurah) {
      let raw = arabicText;
      if (todaySurah.number !== 1 && todaySurah.number !== 9) {
        // Strip leading Bismillah (always 4 tokens: بِسْمِ + ٱللَّهِ + ٱلرَّحْمَٰنِ + ٱلرَّحِيمِ)
        // Match any Unicode variant — strip diacritics for the check only
        const stripped = raw.replace(/^[\u064B-\u065F\u0670]*/u, ""); // lead mark
        const tokens = stripped.split(/\s+/);
        const firstClean = (tokens[0] ?? "").replace(/[\u064B-\u065F\u0670\u0671]/g, "");
        if (firstClean.startsWith("بسم") && tokens.length > 4) {
          raw = tokens.slice(4).join(" ");
        }
      }
      const ws = raw.split(/\s+/).filter(Boolean);
      setWords(ws);
      wordsRef.current = ws;          // ← ref copy so event handlers never see stale state
      setCurrentWordIdx(-1);

      // Precompute cumulative timing thresholds weighted by visible character length
      // (diacritics stripped) — longer consonant clusters ≈ longer pronunciation
      const lengths = ws.map(w => Math.max(1, w.replace(/[\u064B-\u065F\u0670\u0671]/g, "").length));
      const total = lengths.reduce((a, b) => a + b, 0);
      let running = 0;
      wordThresholdsRef.current = lengths.map(l => { running += l / total; return running; });
    } else {
      setWords([]);
      wordsRef.current = [];
      wordThresholdsRef.current = [];
    }
  }, [arabicText, todaySurah]);

  // Load Arabic text + English translation when ayah changes
  const loadArabicText = useCallback(async (surahNum: number, ayahNum: number) => {
    setArabicLoading(true);
    setTranslationLoading(true);
    setArabicText(null);
    setTranslation(null);
    try {
      const [textData, transl] = await Promise.all([
        getAyahText(surahNum, ayahNum),
        getAyahTranslation(surahNum, ayahNum),
      ]);
      setArabicText(textData?.text ?? null);
      setTranslation(transl);
    } catch { /* silent */ } finally {
      setArabicLoading(false);
      setTranslationLoading(false);
    }
  }, []);

  useEffect(() => {
    if (todaySurah) loadArabicText(todaySurah.number, currentAyah);
  }, [todaySurah, currentAyah, loadArabicText]);

  // Attach timeupdate + loadedmetadata directly as DOM listeners so we bypass
  // React's synthetic event system and any stale-closure / batching issues.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onMetadata = () => {
      // Cache duration when it becomes available (may be Infinity for streaming)
      if (isFinite(audio.duration) && audio.duration > 0) {
        audioDurationRef.current = audio.duration;
      }
    };

    const onTimeUpdate = () => {
      const ws = wordsRef.current;
      const thresholds = wordThresholdsRef.current;
      if (ws.length === 0 || thresholds.length === 0) return;

      // Try every possible source for duration; last resort: estimate from word count
      const dur =
        audioDurationRef.current > 0
          ? audioDurationRef.current
          : isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : ws.length * 1.5; // ~1.5 s/word estimate — keeps highlighting alive even for streamed audio

      const progress = Math.min(audio.currentTime / dur, 1);
      setAudioProgress(progress * 100);
      const idx = thresholds.findIndex(t => progress < t);
      setCurrentWordIdx(idx === -1 ? ws.length - 1 : idx);
    };

    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("timeupdate", onTimeUpdate);
    return () => {
      audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("timeupdate", onTimeUpdate);
    };
  }, []); // runs once after mount — reads only refs, no deps needed

  // Load and play main ayah audio
  const loadAudio = useCallback(async (surahNum: number, ayahNum: number, reciterId: string) => {
    if (!audioRef.current) return;
    setAudioLoading(true);
    setIsPlaying(false);
    setCurrentWordIdx(-1);
    audioDurationRef.current = 0; // reset so the new file's metadata is fresh
    try {
      const data = await getRandomAyahAudio(surahNum, ayahNum, reciterId);
      if (data?.audio && audioRef.current) {
        audioRef.current.src = proxiedAudioUrl(data.audio);
        audioRef.current.load();
        await audioRef.current.play();
        setIsPlaying(true);
        markStepDone(1);
      }
    } catch { /* silent */ } finally {
      setAudioLoading(false);
    }
  }, []);

  // Load and play Bismillah, then chain into the main ayah
  const loadBismillahAndPlay = useCallback(async () => {
    if (!todaySurah || !bismillahRef.current) return;
    setBismillahLoading(true);
    try {
      const data = await getRandomAyahAudio(1, 1, selectedReciter); // Al-Fatiha 1:1 = Basmala
      if (data?.audio && bismillahRef.current) {
        bismillahRef.current.src = proxiedAudioUrl(data.audio);
        bismillahRef.current.load();
        await bismillahRef.current.play();
        setPlayingBismillah(true);
      }
    } catch {
      // Bismillah failed — go straight to main audio (use ref so value is always current)
      void loadAudio(todaySurah.number, currentAyahRef.current, selectedReciter);
    } finally {
      setBismillahLoading(false);
    }
  }, [todaySurah, selectedReciter, loadAudio]);

  const stopAll = () => {
    audioRef.current?.pause();
    bismillahRef.current?.pause();
    setIsPlaying(false);
    setPlayingBismillah(false);
  };

  const resetAudio = () => {
    stopAll();
    if (audioRef.current) { audioRef.current.src = ""; }
    if (bismillahRef.current) { bismillahRef.current.src = ""; }
    setAudioProgress(0);
    setCurrentWordIdx(-1);
  };

  // Navigate to a specific ayah number and immediately start playing it
  const goToAyah = useCallback((ayahNum: number) => {
    if (!todaySurah) return;
    currentAyahRef.current = ayahNum;
    setCurrentAyah(ayahNum);
    resetAudio();
    audioDurationRef.current = 0;
    const needsBismillah = ayahNum === 1 && todaySurah.number !== 1 && todaySurah.number !== 9;
    if (needsBismillah) {
      void loadBismillahAndPlay();
    } else {
      void loadAudio(todaySurah.number, ayahNum, selectedReciter);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todaySurah, selectedReciter, loadAudio, loadBismillahAndPlay]);

  const handlePlay = () => {
    if (!todaySurah) return;
    if (isPlaying || playingBismillah) {
      stopAll();
    } else if (audioRef.current?.src) {
      // Resume paused audio
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      // Bismillah is only played once, before the very first ayah of the surah.
      // For ayah 2+ just start the recitation immediately.
      // Al-Fatiha (1) — first ayah IS the Bismillah, don't double it.
      // At-Tawbah (9) — traditionally has no Bismillah at all.
      currentAyahRef.current = currentAyah;
      const shouldPlayBismillah =
        currentAyah === 1 &&
        todaySurah.number !== 1 &&
        todaySurah.number !== 9;
      if (shouldPlayBismillah) {
        void loadBismillahAndPlay();
      } else {
        void loadAudio(todaySurah.number, currentAyah, selectedReciter);
      }
    }
  };

  const handlePrevAyah = () => {
    if (!todaySurah || currentAyah <= 1) return;
    goToAyah(currentAyah - 1);
  };

  const handleNextAyah = () => {
    if (!todaySurah || currentAyah >= todaySurah.numberOfAyahs) return;
    goToAyah(currentAyah + 1);
  };

  const handleReciterChange = (id: string) => {
    setSelectedReciter(id);
    resetAudio();
    audioDurationRef.current = 0;
    if (!todaySurah) return;
    const needsBismillah = currentAyahRef.current === 1 && todaySurah.number !== 1 && todaySurah.number !== 9;
    if (needsBismillah) {
      void loadBismillahAndPlay();
    } else {
      void loadAudio(todaySurah.number, currentAyahRef.current, id);
    }
  };

  // Reset recitation state whenever we move to a different ayah
  useEffect(() => {
    setRecitationResult(null);
    setRecitationScore(null);
    setRecitationError(null);
    setLiveGrades([]);
    setInterimText("");
    finalTranscriptRef.current = "";
    recognitionRef.current?.abort();
    setIsRecording(false);
  }, [currentAyah, todaySurah]);

  // ─── Recitation helpers ────────────────────────────────────────────────────

  /**
   * Deep Arabic normalisation for consonantal-skeleton comparison.
   * The browser's ar-SA ASR strips all tashkeel (diacritics) from its output,
   * so we strip them from the expected text too, then normalise common variants.
   * This means a recitation with perfect tajweed always scores correctly.
   */
  const normaliseAr = (t: string) =>
    t
      // Remove ALL tashkeel / diacritics / Quranic marks
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      // Normalise all alef/hamza variants → bare alef
      .replace(/[أإآٱٰ]/g, "ا")
      // lam-alef ligatures → lam + alef
      .replace(/[لأ]/g, "لا")
      .replace(/[لإ]/g, "لا")
      .replace(/[لآ]/g, "لا")
      // ya maqsura → ya
      .replace(/ى/g, "ي")
      // ta marbuta → ta
      .replace(/ة/g, "ت")
      // waw hamza → waw
      .replace(/ؤ/g, "و")
      // ya hamza → ya
      .replace(/ئ/g, "ي")
      // standalone hamza — ASR often drops it entirely, so remove from expected too
      .replace(/ء/g, "")
      // wasla (alef wasla U+0671) already handled above
      .trim();

  /** Levenshtein distance — capped for performance on long words */
  const lev = (a: string, b: string): number => {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 6) return 99; // fast reject
    const m = a.length, n = b.length;
    const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = a[i-1] === b[j-1]
          ? dp[i-1][j-1]
          : 1 + Math.min(dp[i-1][j-1], dp[i-1][j], dp[i][j-1]);
    return dp[m][n];
  };

  /**
   * Sequence-alignment grading with generous thresholds.
   * Since the ASR compares bare consonants only (no tashkeel), we give a
   * wide tolerance — a "correct" grade is any match within 30% of the word length.
   */
  const alignAndGrade = (
    expected: string[],
    spoken: string[],
  ): (0 | 1 | 2)[] => {
    const m = expected.length, n = spoken.length;
    if (n === 0) return expected.map(() => 2);

    const wordGrade = (e: string, s: string): 0 | 1 | 2 => {
      const d = lev(e, s);
      // Generous thresholds: correct if within 30% edit distance, close if within 55%
      const correctThresh = Math.max(1, Math.round(e.length * 0.30));
      const closeThresh   = Math.max(2, Math.round(e.length * 0.55));
      if (d <= correctThresh) return 0;
      if (d <= closeThresh)   return 1;
      return 2;
    };
    const gradeScore = (g: 0 | 1 | 2) => g === 0 ? 2 : g === 1 ? 1 : 0;

    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const g = wordGrade(expected[i - 1], spoken[j - 1]);
        const matchVal = dp[i - 1][j - 1] + gradeScore(g);
        dp[i][j] = Math.max(dp[i][j - 1], dp[i - 1][j], matchVal);
      }
    }

    const grades: (0 | 1 | 2)[] = new Array(m).fill(2);
    let i = m, j = n;
    while (i > 0 && j > 0) {
      const g = wordGrade(expected[i - 1], spoken[j - 1]);
      const matchVal = dp[i - 1][j - 1] + gradeScore(g);
      if (dp[i][j] === matchVal) {
        grades[i - 1] = g;
        i--; j--;
      } else if (dp[i][j] === dp[i][j - 1]) {
        j--;
      } else {
        i--;
      }
    }
    return grades;
  };

  /** Compute grades from raw transcript and update state */
  const evaluateTranscript = useCallback((transcript: string, isFinal: boolean) => {
    const expectedWords = wordsRef.current;
    if (expectedWords.length === 0) return;
    const normExpected = expectedWords.map(normaliseAr);
    const spokenNorm = normaliseAr(transcript).split(/\s+/).filter(Boolean);
    const grades = alignAndGrade(normExpected, spokenNorm);
    const score = grades.reduce((acc, g) => acc + (g === 0 ? 1 : g === 1 ? 0.5 : 0), 0) / grades.length;

    setLiveGrades(grades);

    if (isFinal) {
      const result = expectedWords.map((word, idx) => ({ word, grade: grades[idx] }));
      setRecitationResult(result);
      setRecitationScore(Math.round(score * 100));
      if (score >= 0.85) markStepDone(2);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecitation = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setRecitationError("Voice recognition isn't available in this browser. Please use Chrome or Edge.");
      return;
    }
    setRecitationResult(null);
    setRecitationScore(null);
    setRecitationError(null);
    setLiveGrades([]);
    setInterimText("");
    finalTranscriptRef.current = "";

    const rec = new SR();
    recognitionRef.current = rec;
    rec.lang = "ar-SA";
    rec.continuous = true;      // keeps listening until Stop is pressed
    rec.interimResults = true;  // gives real-time partial results
    rec.maxAlternatives = 3;

    rec.onstart = () => setIsRecording(true);

    rec.onresult = (e: any) => {
      let final = finalTranscriptRef.current;
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          final += e.results[i][0].transcript + " ";
        } else {
          interim = e.results[i][0].transcript;
        }
      }
      finalTranscriptRef.current = final;
      setInterimText(interim);
      // Update live word colours in real time
      evaluateTranscript((final + " " + interim).trim(), false);
    };

    rec.onerror = (e: any) => {
      if (e.error === "no-speech") return; // normal pause — keep going
      setIsRecording(false);
      if (e.error === "not-allowed") setRecitationError("Microphone access was denied. Please allow mic access and try again.");
      else if (e.error !== "aborted") setRecitationError(`Recognition error: ${e.error}`);
    };

    rec.onend = () => {
      setIsRecording(false);
      // Final evaluation using everything accumulated
      const full = finalTranscriptRef.current.trim();
      if (full) evaluateTranscript(full, true);
    };

    rec.start();
  };

  const stopRecitation = () => {
    recognitionRef.current?.stop(); // triggers onend → final evaluation
  };

  // ──────────────────────────────────────────────────────────────────────────

  // ─── Full-surah sequential player (Step 4) ────────────────────────────────

  const playNextSurahAyah = useCallback(async (ayahNum: number) => {
    if (!todaySurahRef.current || !isSurahPlayingRef.current) return;
    const surah = todaySurahRef.current;
    setSurahPlayIdx(ayahNum);
    surahPlayIdxRef.current = ayahNum;
    try {
      const data = await getRandomAyahAudio(surah.number, ayahNum, selectedReciterRef.current);
      if (!data?.audio || !isSurahPlayingRef.current) return;
      if (!surahAudioRef.current) surahAudioRef.current = new Audio();
      const audio = surahAudioRef.current;
      audio.src = proxiedAudioUrl(data.audio);
      audio.onended = () => {
        const next = surahPlayIdxRef.current + 1;
        if (next <= surah.numberOfAyahs && isSurahPlayingRef.current) {
          void playNextSurahAyah(next);
        } else {
          setIsSurahPlaying(false);
          isSurahPlayingRef.current = false;
          setSurahPlayDone(true);
          markStepDone(4);
        }
      };
      audio.onerror = () => {
        const next = surahPlayIdxRef.current + 1;
        if (next <= surah.numberOfAyahs && isSurahPlayingRef.current) {
          void playNextSurahAyah(next);
        } else {
          setIsSurahPlaying(false);
          isSurahPlayingRef.current = false;
        }
      };
      await audio.play();
    } catch {
      setIsSurahPlaying(false);
      isSurahPlayingRef.current = false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playFullSurah = () => {
    if (!todaySurah) return;
    audioRef.current?.pause();
    setIsPlaying(false);
    bismillahRef.current?.pause();
    setPlayingBismillah(false);
    setSurahPlayDone(false);
    setSurahPlayIdx(0);
    setIsSurahPlaying(true);
    isSurahPlayingRef.current = true;
    void playNextSurahAyah(1);
  };

  const stopFullSurah = () => {
    isSurahPlayingRef.current = false;
    setIsSurahPlaying(false);
    if (surahAudioRef.current) { surahAudioRef.current.pause(); surahAudioRef.current.src = ""; }
  };

  // ──────────────────────────────────────────────────────────────────────────

  const markStepDone = (step: number) => {
    setCompletedSteps(prev => {
      const next = new Set(prev);
      next.add(step);
      return next;
    });
  };

  const selectLevel = (l: Level) => {
    setLevel(l);
    localStorage.setItem(LEVEL_KEY, l);
    setShowLevelPicker(false);
  };

  const handleGoToQuiz = () => {
    markStepDone(4);
    if (!todaySurah) return;
    const juzMap: Record<number, string> = { 30: "juz30", 29: "last5", 28: "last10" };
    setLocation(`/play?mode=surah&difficulty=${level === "beginner" ? "easy" : level === "advanced" ? "hard" : "normal"}&juz=juz30`);
  };

  const STEPS = [
    { num: 1, emoji: "🎧", label: "Listen", desc: "Play the recitation and follow along" },
    { num: 2, emoji: "📖", label: "Read & Reflect", desc: "Read the Arabic text and understand its meaning" },
    { num: 3, emoji: "✅", label: "Test Yourself", desc: "Take a short quiz on what you've heard" },
  ];

  if (showLevelPicker) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg space-y-6 text-center"
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mx-auto">
            <GraduationCap className="w-8 h-8 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold mb-2">What's your level?</h1>
            <p className="text-muted-foreground">This helps us tailor your daily learning plan to where you are now. You can change this at any time.</p>
          </div>
          <div className="space-y-3">
            {([
              { id: "beginner", label: "Beginner", desc: "I'm new to Quran / can't read Arabic yet", emoji: "🌱", color: "border-emerald-500/50 hover:bg-emerald-500/5" },
              { id: "intermediate", label: "Intermediate", desc: "I can read Arabic and know some short surahs", emoji: "📈", color: "border-blue-500/50 hover:bg-blue-500/5" },
              { id: "advanced", label: "Advanced", desc: "I've memorized Juz 30+ and practice regularly", emoji: "🏆", color: "border-amber-500/50 hover:bg-amber-500/5" },
            ] as const).map(opt => (
              <motion.button
                key={opt.id}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => selectLevel(opt.id)}
                className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all ${opt.color} border-border`}
              >
                <span className="text-3xl">{opt.emoji}</span>
                <div>
                  <p className="font-bold">{opt.label}</p>
                  <p className="text-sm text-muted-foreground">{opt.desc}</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground ml-auto" />
              </motion.button>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  const levelLabel = level === "beginner" ? "Beginner" : level === "intermediate" ? "Intermediate" : "Advanced";
  const levelColor = level === "beginner" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
    : level === "intermediate" ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";

  return (
    <div className="flex-1 container mx-auto max-w-3xl px-4 py-8 flex flex-col gap-6">
      {/* Hidden audio elements */}
      <audio
        ref={bismillahRef}
        onEnded={() => {
          setPlayingBismillah(false);
          // Use ref so we always load the correct ayah regardless of render cycle
          if (todaySurah) void loadAudio(todaySurah.number, currentAyahRef.current, selectedReciter);
        }}
      />
      <audio
        ref={audioRef}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => { setIsPlaying(false); markStepDone(1); setAudioProgress(0); setCurrentWordIdx(-1); }}
      />

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="text-2xl font-bold">Today's Learning Plan</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={`text-xs ${levelColor}`}>{levelLabel}</Badge>
          <button
            onClick={() => setShowLevelPicker(true)}
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
          >
            Change
          </button>
        </div>
      </motion.div>

      {/* 3-step progress bar */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.05 }}
        className="bg-card/50 border border-border/50 rounded-2xl p-4"
      >
        <div className="flex items-center gap-3">
          {STEPS.map((step, i) => (
            <div key={step.num} className="flex items-center gap-3 flex-1 min-w-0">
              <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                completedSteps.has(step.num)
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 border-2 border-border text-muted-foreground"
              }`}>
                {completedSteps.has(step.num)
                  ? <CheckCircle2 className="w-4 h-4" />
                  : <span className="text-sm font-bold">{step.num}</span>}
              </div>
              <div className="min-w-0 hidden sm:block">
                <p className="text-xs font-semibold">{step.emoji} {step.label}</p>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`h-0.5 flex-1 rounded-full transition-all ${completedSteps.has(step.num) ? "bg-primary/40" : "bg-border"}`} />
              )}
            </div>
          ))}
        </div>
      </motion.div>

      {/* Today's surah */}
      {todaySurah && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card/80 to-card/60 p-5"
        >
          <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: "radial-gradient(circle at 80% 20%, var(--primary) 0%, transparent 60%)" }} />
          <div className="flex items-start justify-between mb-4 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">Today's Focus Surah</p>
              <h2 className="text-xl font-bold">{todaySurah.englishName}</h2>
              <p className="text-sm text-muted-foreground">{todaySurah.englishNameTranslation} · {todaySurah.numberOfAyahs} ayahs · {todaySurah.revelationType}</p>
            </div>
            <p className="font-arabic text-3xl text-primary font-medium leading-loose">{todaySurah.name}</p>
          </div>

          {/* Ayah navigation */}
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs text-muted-foreground font-semibold">Ayah {currentAyah} of {todaySurah.numberOfAyahs}</p>
            <div className="flex items-center gap-1">
              <button onClick={handlePrevAyah} disabled={currentAyah <= 1}
                className="p-1.5 rounded-lg hover:bg-muted/60 disabled:opacity-30 transition-all">
                <SkipBack className="w-4 h-4" />
              </button>
              <button onClick={handleNextAyah} disabled={currentAyah >= todaySurah.numberOfAyahs}
                className="p-1.5 rounded-lg hover:bg-muted/60 disabled:opacity-30 transition-all">
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ── Mushaf-style Quran page display ── */}
          <div className="mb-5 rounded-2xl border border-amber-300/40 dark:border-amber-700/30 bg-[#fdf6e3] dark:bg-[#1a160d] overflow-hidden">
            {/* Decorative top border */}
            <div className="h-1.5 bg-gradient-to-r from-amber-700/40 via-amber-500/60 to-amber-700/40" />

            <div className="px-6 py-5">
              {/* Bismillah — shown for all surahs except At-Tawbah (9) */}
              {todaySurah.number !== 9 && (
                <div className={`text-center mb-5 pb-4 border-b border-amber-400/30 transition-colors ${playingBismillah ? 'text-primary' : 'text-amber-900 dark:text-amber-100'}`}>
                  <p
                    dir="rtl" lang="ar"
                    className="text-3xl leading-[4rem] tracking-wide select-none"
                    style={{ fontFamily: "'Amiri', 'Scheherazade New', 'Noto Naskh Arabic', serif" }}
                  >
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                  <p className={`text-sm italic mt-1 transition-colors ${playingBismillah ? 'text-primary/80 animate-pulse font-medium' : 'text-amber-700/70 dark:text-amber-300/60'}`}>
                    {playingBismillah ? "🎙️ Reciting Bismillah…" : "In the name of Allah, the Most Gracious, the Most Merciful"}
                  </p>
                </div>
              )}

              {/* Word-by-word ayah text */}
              {arabicLoading ? (
                <div className="space-y-4 py-4">
                  <div className="h-9 bg-amber-900/10 rounded-full animate-pulse w-full" />
                  <div className="h-9 bg-amber-900/10 rounded-full animate-pulse w-3/4 ml-auto" />
                </div>
              ) : words.length > 0 ? (
                <div dir="rtl" lang="ar" className="flex flex-wrap justify-center gap-x-3 gap-y-5 py-2">
                  {words.map((word, i) => (
                    <motion.span
                      key={`${currentAyah}-${i}`}
                      className={`
                        inline-block text-[1.7rem] leading-[3.2rem] select-none cursor-default
                        transition-all duration-150
                        ${i === currentWordIdx
                          ? 'text-primary underline decoration-primary decoration-[2.5px] underline-offset-[6px] scale-110 font-bold'
                          : i < currentWordIdx
                          ? 'text-amber-700/50 dark:text-amber-300/40'
                          : 'text-amber-900 dark:text-amber-100'}
                      `}
                      style={{ fontFamily: "'Amiri', 'Scheherazade New', 'Noto Naskh Arabic', serif" }}
                      animate={i === currentWordIdx ? { scale: 1.1 } : { scale: 1 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    >
                      {word}
                    </motion.span>
                  ))}
                  {/* Ayah number marker */}
                  <span
                    className="inline-block text-2xl text-amber-600/70 dark:text-amber-400/60 self-center"
                    style={{ fontFamily: "'Amiri', serif" }}
                  >
                    ﴿{currentAyah}﴾
                  </span>
                </div>
              ) : null}

              {/* English translation */}
              <div className="mt-5 pt-4 border-t border-amber-400/25">
                {translationLoading ? (
                  <div className="h-4 bg-amber-900/10 rounded-full animate-pulse w-4/5 mx-auto" />
                ) : translation ? (
                  <p className="text-sm text-center leading-relaxed text-amber-800/80 dark:text-amber-200/70 italic">
                    "{translation}"
                  </p>
                ) : null}
                <p className="text-[10px] text-center text-amber-600/50 dark:text-amber-400/40 mt-2 tracking-wide">
                  Saheeh International · {todaySurah.englishName} {currentAyah}
                </p>
              </div>
            </div>

            {/* Decorative bottom border */}
            <div className="h-1.5 bg-gradient-to-r from-amber-700/40 via-amber-500/60 to-amber-700/40" />
          </div>

          {/* Audio player */}
          <div className="space-y-3">
            <div className="h-1.5 bg-amber-200/40 dark:bg-amber-900/30 rounded-full overflow-hidden">
              <motion.div
                style={{ width: `${audioProgress}%` }}
                className="h-full bg-primary rounded-full transition-all duration-200"
              />
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={handlePlay}
                disabled={audioLoading || bismillahLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 disabled:opacity-60"
              >
                {audioLoading || bismillahLoading
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : (isPlaying || playingBismillah)
                  ? <Pause className="w-4 h-4" />
                  : <Play className="w-4 h-4" />}
                {bismillahLoading
                  ? "Loading Bismillah…"
                  : playingBismillah
                  ? "Pause"
                  : audioLoading
                  ? "Loading…"
                  : isPlaying
                  ? "Pause"
                  : (currentAyah === 1 && todaySurah.number !== 1 && todaySurah.number !== 9)
                  ? "▶ Play with Bismillah"
                  : "▶ Play Ayah"}
              </button>
              <p className="text-xs text-muted-foreground">
                {playingBismillah
                  ? "🕌 Bismillah — ayah follows automatically"
                  : isPlaying
                  ? "🎧 Follow the underlined word as it reads"
                  : currentWordIdx >= 0
                  ? "✓ Played — press again to replay"
                  : (currentAyah === 1 && todaySurah.number !== 1 && todaySurah.number !== 9)
                  ? "Bismillah plays first, then the ayah"
                  : "Press play to start"}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Step 1 — Listen */}
      <StepCard
        num={1} emoji="🎧" title="Step 1 — Listen" done={completedSteps.has(1)}
        onDone={() => markStepDone(1)}
      >
        <p className="text-sm text-muted-foreground">
          Press play above to listen to the recitation. Try to repeat each ayah out loud after the reciter. Listen at least 3 times before moving on.
        </p>
        {/* Reciter selector */}
        <div className="mt-3">
          <p className="text-xs font-semibold text-muted-foreground mb-2">Choose a reciter for learning:</p>
          <div className="flex flex-wrap gap-2">
            {LEARNING_RECITERS.map(r => (
              <button
                key={r.id}
                onClick={() => handleReciterChange(r.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  selectedReciter === r.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/40 text-muted-foreground"
                }`}
              >
                {r.emoji} {r.name.split(" ").slice(-1)[0]}
              </button>
            ))}
          </div>
        </div>
      </StepCard>

      {/* Step 2 — Recite & Check */}
      <StepCard
        num={2} emoji="🎤" title="Step 2 — Recite & Check" done={completedSteps.has(2)}
        onDone={() => markStepDone(2)}
      >
        <div className="space-y-5">

          {/* Ayah word display — quran.com style, always visible, live colour updates */}
          {words.length > 0 && (
            <div className="bg-muted/20 border border-border/40 rounded-2xl px-5 py-5">
              <div
                dir="rtl"
                lang="ar"
                className="flex flex-wrap justify-center gap-x-1 gap-y-3"
                style={{ fontFamily: "'Amiri', 'Scheherazade New', serif" }}
              >
                {words.map((word, idx) => {
                  const grade = recitationResult
                    ? recitationResult[idx]?.grade
                    : isRecording || liveGrades.length > 0
                    ? liveGrades[idx]
                    : undefined;

                  return (
                    <motion.span
                      key={idx}
                      layout
                      className={`relative inline-block text-2xl leading-[2.4] px-1 cursor-default select-none transition-colors duration-300 rounded
                        ${grade === 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : grade === 1
                          ? "text-amber-600 dark:text-amber-400"
                          : grade === 2
                          ? "text-red-500/80"
                          : isRecording
                          ? "text-foreground/50"
                          : "text-foreground/90"}`}
                    >
                      {word}
                      {/* dot indicator */}
                      {grade !== undefined && (
                        <span className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full
                          ${grade === 0 ? "bg-emerald-500" : grade === 1 ? "bg-amber-400" : "bg-red-500"}`}
                        />
                      )}
                    </motion.span>
                  );
                })}
              </div>

              {/* Live "hearing" text */}
              {isRecording && interimText && (
                <p className="text-center text-xs text-muted-foreground mt-3 italic opacity-70">
                  Hearing: {interimText}
                </p>
              )}
            </div>
          )}

          {/* Mic / Stop button */}
          <div className="flex items-center gap-3">
            <button
              onClick={isRecording ? stopRecitation : startRecitation}
              disabled={words.length === 0}
              className={`relative flex items-center gap-2 px-6 py-2.5 rounded-full font-semibold text-sm transition-all shadow-lg disabled:opacity-50
                ${isRecording
                  ? "bg-red-500 text-white shadow-red-500/30 hover:bg-red-600"
                  : "bg-primary text-primary-foreground shadow-primary/20 hover:bg-primary/90"}`}
            >
              {isRecording && (
                <span className="absolute inset-0 rounded-full animate-ping bg-red-400/30" />
              )}
              <Mic2 className="w-4 h-4 relative z-10" />
              <span className="relative z-10">
                {isRecording ? "Stop & Check" : recitationResult ? "Try Again" : "Start Reciting"}
              </span>
            </button>
            {isRecording && (
              <span className="text-sm text-red-500 font-medium animate-pulse">🎙 Listening…</span>
            )}
          </div>

          {/* Error */}
          {recitationError && (
            <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 rounded-xl px-4 py-3">
              {recitationError}
            </p>
          )}

          {/* Final score + legend after stopping */}
          {recitationResult && recitationScore !== null && !isRecording && (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              {/* Score row */}
              <div className={`flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-full w-fit
                ${recitationScore >= 80 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : recitationScore >= 50 ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "bg-red-500/10 text-red-500"}`}
              >
                {recitationScore >= 80 ? "🌟" : recitationScore >= 50 ? "💪" : "🔄"}
                {recitationScore >= 99
                  ? "Perfect recitation! MashAllah!"
                  : `${recitationResult.filter(w => w.grade === 0).length} correct · ${recitationResult.filter(w => w.grade === 1).length} close · ${recitationResult.filter(w => w.grade === 2).length} missed`}
              </div>

              {/* Legend */}
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />Correct</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />Close</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" />Missed</span>
              </div>

              {/* Advice */}
              {recitationScore < 85 && (
                <p className="text-xs text-muted-foreground">
                  {recitationResult.some(w => w.grade === 2)
                    ? "Red words were missed. Listen to the ayah again and pay special attention to those words, then try again."
                    : "Almost there! A few words were close. Listen carefully and try once more."}
                </p>
              )}

              {recitationScore >= 85 && (
                <button
                  onClick={() => markStepDone(2)}
                  className="text-xs px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-semibold hover:bg-emerald-500/20 transition-all"
                >
                  ✓ Mark Step 2 as done
                </button>
              )}
            </motion.div>
          )}

          {!recitationResult && !isRecording && words.length > 0 && (
            <p className="text-xs text-muted-foreground">
              💡 Read along with the words above as you recite — words will turn green as you say them correctly.
            </p>
          )}
        </div>
      </StepCard>

      {/* Step 3 — Read & Reflect */}
      <StepCard
        num={3} emoji="📖" title="Step 3 — Read & Reflect" done={completedSteps.has(3)}
        onDone={() => markStepDone(3)}
      >
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Read the Arabic text above carefully. Look up the meaning in a translation if you have one. Try to understand what the ayah is saying.
          </p>
          {/* Physical Quran / Quran.com callout */}
          <div className="flex items-start gap-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-300/40 dark:border-amber-700/30 rounded-xl p-3.5">
            <span className="text-2xl flex-shrink-0">📖</span>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Follow along in a physical Quran</p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/70 leading-relaxed">
                Reading from a real mushaf builds a stronger connection. If you don't have one yet, consider buying a copy — any bookshop or Islamic centre will have one.
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/70 leading-relaxed">
                You can also follow along on <a href="https://quran.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline hover:text-primary transition-colors">Quran.com</a> — it has a beautiful mushaf view with word-by-word translation.
              </p>
            </div>
          </div>

          <div className="bg-muted/30 rounded-xl p-3 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">💡 Learning tips for this ayah:</p>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>• Read the ayah slowly, number by number — don't rush</li>
              <li>• Look at the Arabic text while listening to connect sounds with letters</li>
              <li>• If a word is unclear, look it up in a Quran vocabulary app</li>
            </ul>
          </div>
          {todaySurah && (
            <a
              href={`https://quran.com/${todaySurah.number}/${currentAyah}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <BookOpen className="w-3 h-3" />
              View {todaySurah.englishName} {currentAyah} on Quran.com →
            </a>
          )}
        </div>
      </StepCard>

      {/* Step 4 — Listen to Full Surah */}
      <StepCard
        num={4} emoji="🎧" title="Step 4 — Listen to Full Surah" done={completedSteps.has(4)}
        onDone={() => markStepDone(4)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Now listen to the entire surah from beginning to end without interruption. Let the words wash over you — this is the final step to cement what you've learned today.
          </p>

          {/* Play / Stop button */}
          <div className="flex items-center gap-3">
            {!isSurahPlaying ? (
              <button
                onClick={surahPlayDone ? playFullSurah : playFullSurah}
                disabled={!todaySurah}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50"
              >
                <Volume2 className="w-4 h-4" />
                {surahPlayDone ? "Listen Again" : surahPlayIdx > 0 ? "Resume" : `Play Full Surah · ${todaySurah?.englishName ?? ""}`}
              </button>
            ) : (
              <button
                onClick={stopFullSurah}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm bg-red-500 text-white shadow-lg shadow-red-500/30 hover:bg-red-600 transition-all"
              >
                <Square className="w-4 h-4 fill-white" />
                Stop
              </button>
            )}
          </div>

          {/* Progress while playing */}
          {(isSurahPlaying || (surahPlayIdx > 0 && !surahPlayDone)) && todaySurah && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  {isSurahPlaying && <span className="w-2 h-2 bg-primary rounded-full animate-pulse inline-block" />}
                  {isSurahPlaying ? `Playing Ayah ${surahPlayIdx} of ${todaySurah.numberOfAyahs}` : `Paused at Ayah ${surahPlayIdx}`}
                </span>
                <span>{Math.round((surahPlayIdx / todaySurah.numberOfAyahs) * 100)}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <motion.div
                  className="bg-primary rounded-full h-2"
                  initial={{ width: 0 }}
                  animate={{ width: `${(surahPlayIdx / todaySurah.numberOfAyahs) * 100}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
            </motion.div>
          )}

          {/* Completion */}
          {surahPlayDone && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3"
            >
              <span className="text-2xl">🎉</span>
              <div>
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  Surah complete! MashAllah!
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  You've completed all {todaySurah?.numberOfAyahs} ayahs of {todaySurah?.englishName}. Today's plan is done!
                </p>
              </div>
            </motion.div>
          )}

          {!isSurahPlaying && !surahPlayDone && surahPlayIdx === 0 && (
            <p className="text-xs text-muted-foreground">
              💡 Tip: Try to follow along in your mind as the recitation plays. No looking at the text — just listen.
            </p>
          )}
        </div>
      </StepCard>

      {/* Reciter Recommendations */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <div className="bg-card/50 border border-border/50 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Mic2 className="w-4 h-4 text-primary" />
            <p className="text-sm font-bold">Best Reciters for Learning & Memorization</p>
          </div>
          <div className="space-y-3">
            {LEARNING_RECITERS.map(r => (
              <div key={r.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/20 border border-border/30">
                <span className="text-2xl flex-shrink-0">{r.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <p className="text-sm font-semibold">{r.name}</p>
                    <Badge className={`text-[10px] ${r.badgeColor}`}>{r.badge}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground/70 mb-1">{r.style}</p>
                  <p className="text-xs text-muted-foreground">{r.note}</p>
                </div>
                <button
                  onClick={() => handleReciterChange(r.id)}
                  className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-lg border font-medium transition-all ${
                    selectedReciter === r.id
                      ? "bg-primary/10 border-primary/40 text-primary"
                      : "border-border hover:border-primary/40 text-muted-foreground"
                  }`}
                >
                  {selectedReciter === r.id ? "Selected" : "Use"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Beginner Guidance */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        <div className="bg-gradient-to-br from-emerald-500/5 via-card/80 to-card/60 border border-emerald-500/20 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Guidance for Learners</p>
          </div>

          {/* Teacher emphasis */}
          <div className="mb-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200 mb-1">👨‍🏫 Always Seek a Teacher First</p>
            <p className="text-sm text-emerald-800/80 dark:text-emerald-200/80">
              The Quran was transmitted from teacher to student for 1400+ years. A qualified teacher (ustadh) is the best way to learn correct pronunciation and tajweed. If possible, join your local masjid's Quran classes or find an online Quran teacher.
            </p>
          </div>

          {/* Physical Quran tip */}
          <div className="mb-4 flex items-start gap-3 bg-amber-500/8 border border-amber-400/25 rounded-xl p-4">
            <span className="text-xl flex-shrink-0">📗</span>
            <div>
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200 mb-1">Get a Physical Quran</p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/70 leading-relaxed">
                Having a real mushaf in your hands makes a big difference. Buy one from a bookshop, your local Islamic centre, or online.
                You can also use{" "}
                <a href="https://quran.com" target="_blank" rel="noopener noreferrer"
                  className="font-semibold underline hover:opacity-80 transition-opacity">
                  Quran.com
                </a>{" "}
                which has a free digital mushaf with tajweed colour-coding and word-by-word translation.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BEGINNER_TIPS.slice(1).map(tip => (
              <div key={tip.title} className="bg-background/50 border border-border/30 rounded-xl p-3">
                <p className="text-sm font-semibold mb-1">{tip.emoji} {tip.title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{tip.text}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Back to home */}
      <div className="flex justify-center pb-4">
        <button
          onClick={() => setLocation("/")}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
        >
          ← Back to home
        </button>
      </div>
    </div>
  );
}

function StepCard({
  num, emoji, title, done, onDone, children,
}: {
  num: number; emoji: string; title: string; done: boolean;
  onDone: () => void; children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + num * 0.06 }}
      className={`rounded-2xl border-2 p-5 transition-all ${done ? "border-primary/30 bg-primary/5" : "border-border/50 bg-card/50"}`}
    >
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${done ? "bg-primary/10" : "bg-muted/40"}`}>
            {emoji}
          </div>
          <div>
            <p className="font-bold text-sm">{title}</p>
          </div>
        </div>
        <button
          onClick={onDone}
          className={`flex-shrink-0 flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-all ${
            done
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border hover:border-primary/40 text-muted-foreground"
          }`}
        >
          {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
          {done ? "Done" : "Mark done"}
        </button>
      </div>
      {children}
    </motion.div>
  );
}
