import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Check, X, Home as HomeIcon, RotateCw, ChevronRight, Volume2, Trophy, Lightbulb, Share2, BookOpen, MapPin, LogOut } from "lucide-react";
import confetti from "canvas-confetti";
import { getSurahs, getAyahText, getAyahTranslation, getRandomAyahAudio, getRandomInt, getRandomItems, proxiedAudioUrl, pickRandomReciter, getSurahDisplayName, SURAH_TO_JUZ, type Surah } from "@/lib/quran-api";
import { useT, useLang } from "@/lib/i18n";
import { playCorrectSound, playIncorrectSound } from "@/lib/sfx";

type Difficulty = "easy" | "normal" | "hard";
/** Gameplay style — picked per difficulty on the home screen:
 *  - "surah": classic "name the surah" rounds
 *  - "next":  "Continue the Ayah" rounds (player picks ayah N+1 in Arabic)
 *  - "mix":   half surah-guessing, half next-ayah, shuffled */
type PlayStyle = "surah" | "next" | "mix";

/** A multiple-choice option.
 *  - Surah-guessing modes: `englishName` is the surah name shown on the button.
 *  - Continue-the-Ayah (Hafiz) mode: `englishName` is a unique tag like
 *    `continue:${surah}:${ayah}` used only for matching, and `arabicText`
 *    holds the Arabic ayah text that's actually rendered on the button. */
type Choice = {
  englishName: string;
  surahNumber: number;
  arabicText?: string;
};

type Question = {
  arabicText: string;
  correctSurahName: string;
  correctSurahNumber: number;
  correctSurahArabicName: string;
  ayahNumberInSurah: number;
  totalAyahsInSurah: number;
  revelationType: string;          // "Meccan" | "Medinan"
  choices: Choice[]; // 4 surah names + numbers, shuffled, one matches correctSurahNumber
  audioUrl: string;
  reciterName: string;
  /** The `choice.englishName` of the correct answer. Used for matching when
   *  the user picks an option. In Hafiz / Continue mode this is an internal
   *  tag (`continue:S:N`) so each Arabic ayah option is uniquely keyed even
   *  if two distractors happen to come from the same surah; in other modes
   *  it's the real English surah name. Display always uses `correctSurahName`
   *  / `correctSurahArabicName` instead. */
  correctChoiceId: string;
  /** Hafiz Mode flag — when true, choices render Arabic ayah text and the
   *  player must pick which ayah immediately follows the one they heard. */
  isContinueMode?: boolean;
};

const TOTAL_QUESTIONS = 10;

/** Render a score that may have a half-point. Whole numbers stay as
 *  integers; halves render as "7.5" (not "7.50"). */
function formatScore(n: number): string {
  return n % 1 === 0 ? String(n) : n.toFixed(1);
}

/** Curated list of surahs commonly recognized by anyone with basic Quran
 *  familiarity (Friday surahs, daily-recitation surahs, well-known stories,
 *  etc.). All are LONGER surahs (none from Juz 30) so Normal mode is harder
 *  than Easy — but every entry is a "household name" so it's not as brutal
 *  as quizzing on obscure middle-juz surahs. */
const NORMAL_FAMOUS_SURAHS = new Set<number>([
  1,   // Al-Fatiha
  2,   // Al-Baqarah
  3,   // Ali 'Imran
  12,  // Yusuf
  17,  // Al-Isra
  18,  // Al-Kahf (Friday)
  19,  // Maryam
  20,  // Ta-Ha
  24,  // An-Nur
  25,  // Al-Furqan
  32,  // As-Sajdah
  36,  // Yasin (heart of the Quran)
  44,  // Ad-Dukhan
  48,  // Al-Fath
  49,  // Al-Hujurat
  50,  // Qaf
  53,  // An-Najm
  54,  // Al-Qamar
  55,  // Ar-Rahman
  56,  // Al-Waqi'ah
  57,  // Al-Hadid
  59,  // Al-Hashr
  61,  // As-Saff
  62,  // Al-Jumu'ah
  63,  // Al-Munafiqun
  65,  // At-Talaq
  66,  // At-Tahrim
]);

/** Filter which surahs can be selected based on difficulty.
 *  - easy:   Juz 29 + Juz 30 (surahs 67–114)
 *  - normal: curated commonly-recited surahs (Yasin, Kahf, Mulk, etc.)
 *  - hard (Hafiz Mode): the WHOLE Quran (surahs 2–114) — for real huffaz */
function poolForDifficulty(surahs: Surah[], difficulty: Difficulty): Surah[] {
  return surahs.filter(s => {
    if (difficulty === "easy") {
      // Juz 29 starts at Al-Mulk (67); juz 30 runs through An-Nas (114).
      return s.number >= 67;
    }
    if (difficulty === "normal") {
      return NORMAL_FAMOUS_SURAHS.has(s.number);
    }
    // Hard / Hafiz Mode: surahs 2–77 — the bulk of the mushaf, excluding
    // Juz 30 (78–114) which is what people memorize first.
    return s.number >= 2 && s.number <= 77;
  });
}

/** Pick which ayah number to quote (for Surah-guessing mode) based on difficulty.
 *  Easy/Normal: early ayahs (more recognizable).
 *  Hafiz Mode: skip the first couple of ayahs — pull from deeper in the surah. */
function pickAyahNumber(numberOfAyahs: number, difficulty: Difficulty): number {
  if (difficulty === "hard") {
    const start = Math.min(3, numberOfAyahs);
    const end = numberOfAyahs;
    if (end <= start) return end;
    return getRandomInt(start, end);
  }
  return getRandomInt(1, Math.min(numberOfAyahs, 7));
}

/** Pick which ayah to play in Continue-the-Ayah mode. Must leave at least
 *  one ayah AFTER it (so we can ask "what comes next"). Depth scales with
 *  difficulty so easy mode stays beginner-friendly even on short surahs. */
function pickContinueAyah(numberOfAyahs: number, difficulty: Difficulty): number {
  const last = numberOfAyahs - 1;
  if (difficulty === "easy") {
    // Anywhere up to the second-to-last ayah — short juz-30 surahs make
    // this very approachable.
    return getRandomInt(1, Math.max(1, last));
  }
  if (difficulty === "normal") {
    const start = Math.min(2, last);
    return getRandomInt(start, Math.max(start, last));
  }
  // Hafiz: pull from deeper in the surah.
  const start = Math.min(3, last);
  return getRandomInt(start, Math.max(start, last));
}

/** Build an everyayah.com CDN url so fallback audio works even if the main API is down */
function fallbackAudioUrl(surah: number, ayah: number): string {
  const s = String(surah).padStart(3, "0");
  const a = String(ayah).padStart(3, "0");
  return `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`;
}

/** Offline fallback — used if API calls fail. 10 well-known ayahs. */
type FallbackBase = {
  arabicText: string;
  correctSurahName: string;
  correctSurahNumber: number;
  correctSurahArabicName: string;
  ayahNumberInSurah: number;
  totalAyahsInSurah: number;
  revelationType: string;
  audioUrl: string;
  reciterName: string;
};
const FALLBACK_QUESTIONS: FallbackBase[] = [
  { arabicText: "قُلْ هُوَ ٱللَّهُ أَحَدٌ", correctSurahName: "Al-Ikhlas", correctSurahNumber: 112, correctSurahArabicName: "الإخلاص", ayahNumberInSurah: 1, totalAyahsInSurah: 4,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(112, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ", correctSurahName: "Al-Falaq", correctSurahNumber: 113, correctSurahArabicName: "الفلق",   ayahNumberInSurah: 1, totalAyahsInSurah: 5,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(113, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ", correctSurahName: "An-Nas",   correctSurahNumber: 114, correctSurahArabicName: "الناس",   ayahNumberInSurah: 1, totalAyahsInSurah: 6,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(114, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "تَبَّتْ يَدَآ أَبِى لَهَبٍ وَتَبَّ", correctSurahName: "Al-Masad", correctSurahNumber: 111, correctSurahArabicName: "المسد",   ayahNumberInSurah: 1, totalAyahsInSurah: 5,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(111, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ", correctSurahName: "Al-Kawthar", correctSurahNumber: 108, correctSurahArabicName: "الكوثر",  ayahNumberInSurah: 1, totalAyahsInSurah: 3,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(108, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", correctSurahName: "An-Nasr",   correctSurahNumber: 110, correctSurahArabicName: "النصر",   ayahNumberInSurah: 1, totalAyahsInSurah: 3,  revelationType: "Medinan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(110, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَٰبِ ٱلْفِيلِ", correctSurahName: "Al-Fil",    correctSurahNumber: 105, correctSurahArabicName: "الفيل",   ayahNumberInSurah: 1, totalAyahsInSurah: 5,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(105, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "لِإِيلَٰفِ قُرَيْشٍ", correctSurahName: "Quraysh", correctSurahNumber: 106, correctSurahArabicName: "قريش",    ayahNumberInSurah: 1, totalAyahsInSurah: 4,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(106, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "أَرَءَيْتَ ٱلَّذِى يُكَذِّبُ بِٱلدِّينِ", correctSurahName: "Al-Ma'un",   correctSurahNumber: 107, correctSurahArabicName: "الماعون", ayahNumberInSurah: 1, totalAyahsInSurah: 7,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(107, 1)), reciterName: "Mishary Rashid Alafasy" },
  { arabicText: "وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ", correctSurahName: "Al-Humazah",correctSurahNumber: 104, correctSurahArabicName: "الهمزة",  ayahNumberInSurah: 1, totalAyahsInSurah: 9,  revelationType: "Meccan", audioUrl: proxiedAudioUrl(fallbackAudioUrl(104, 1)), reciterName: "Mishary Rashid Alafasy" },
];

const FALLBACK_POOL: Choice[] = [
  { englishName: "Al-Ikhlas",   surahNumber: 112 },
  { englishName: "Al-Falaq",    surahNumber: 113 },
  { englishName: "An-Nas",      surahNumber: 114 },
  { englishName: "Al-Masad",    surahNumber: 111 },
  { englishName: "Al-Kawthar",  surahNumber: 108 },
  { englishName: "An-Nasr",     surahNumber: 110 },
  { englishName: "Al-Fil",      surahNumber: 105 },
  { englishName: "Quraysh",     surahNumber: 106 },
  { englishName: "Al-Ma'un",    surahNumber: 107 },
  { englishName: "Al-Humazah",  surahNumber: 104 },
  { englishName: "Al-Asr",      surahNumber: 103 },
  { englishName: "At-Takathur", surahNumber: 102 },
  { englishName: "Al-Qari'ah",  surahNumber: 101 },
  { englishName: "Al-Adiyat",   surahNumber: 100 },
  { englishName: "Az-Zalzalah", surahNumber: 99  },
  { englishName: "Al-Bayyinah", surahNumber: 98  },
  { englishName: "Al-Qadr",     surahNumber: 97  },
  { englishName: "Al-Alaq",     surahNumber: 96  },
  { englishName: "At-Tin",      surahNumber: 95  },
  { englishName: "Ash-Sharh",   surahNumber: 94  },
];

function buildChoices(correct: Choice, distractorPool: Choice[]): Choice[] {
  const wrong = distractorPool.filter(c => c.surahNumber !== correct.surahNumber);
  const picks = getRandomItems(wrong, 3);
  const all = [...picks, correct];
  return all.sort(() => Math.random() - 0.5);
}

/** Pick a "middle" ayah from a surah for use as a distractor in Continue
 *  mode — never ayah 1 (too recognizable as a surah opening) and never the
 *  final ayah (which often has a distinctive closing cadence). */
function pickMiddleAyah(numberOfAyahs: number): number {
  if (numberOfAyahs <= 3) return 2;
  const start = 2;
  const end = numberOfAyahs - 1;
  return getRandomInt(start, end);
}

/** Build a single Hafiz Mode question: play ayah N of some surah, and have
 *  the player pick which Arabic text is ayah N+1 — distractors are middle
 *  ayahs from three other surahs, so no option is obviously a surah opening
 *  or closing. */
async function buildContinueQuestion(s: Surah, pool: Surah[], difficulty: Difficulty): Promise<Question | null> {
  // Need at least one ayah AFTER the played one. Skip 1-ayah surahs.
  if (s.numberOfAyahs < 2) return null;
  const ayahN = pickContinueAyah(s.numberOfAyahs, difficulty);
  const reciter = pickRandomReciter();

  // Over-pick distractor surahs (5 instead of 3) so that transient API
  // failures on individual ayah fetches don't wipe out the whole question.
  // We just need 3 to succeed.
  const distractorPool = getRandomItems(pool.filter(p => p.number !== s.number), 6);
  if (distractorPool.length < 3) return null;

  try {
    // Correct half is required — if either the audio or next-ayah text
    // fails, this question can't be built. Distractors are resilient.
    const [audioAyah, nextAyahText] = await Promise.all([
      getRandomAyahAudio(s.number, ayahN, reciter.id),
      getAyahText(s.number, ayahN + 1),
    ]);

    // Fire all distractor fetches in parallel; keep the first 3 that succeed.
    const distractorResults = await Promise.allSettled(
      distractorPool.map((d) => getAyahText(d.number, pickMiddleAyah(d.numberOfAyahs)).then(t => ({ d, text: t.text })))
    );
    const succeeded = distractorResults
      .filter((r): r is PromiseFulfilledResult<{ d: Surah; text: string }> => r.status === "fulfilled")
      .slice(0, 3);
    if (succeeded.length < 3) return null;

    const correctTag = `continue:${s.number}:${ayahN + 1}`;
    const correctChoice: Choice = {
      englishName: correctTag,
      surahNumber: s.number,
      arabicText: nextAyahText.text,
    };
    const distractorChoices: Choice[] = succeeded.map(({ value }, i) => ({
      englishName: `continue:${value.d.number}:distractor-${i}`,
      surahNumber: value.d.number,
      arabicText: value.text,
    }));
    const shuffled = [...distractorChoices, correctChoice].sort(() => Math.random() - 0.5);

    return {
      // Show the Arabic text of the ayah being recited so the player can
      // read along while listening. The challenge is still to pick the
      // NEXT ayah (correctChoiceId) from the 4 Arabic options below.
      arabicText: audioAyah.text,
      // Display uses the REAL surah name; matching uses correctChoiceId below.
      correctSurahName: s.englishName,
      correctChoiceId: correctTag,
      correctSurahNumber: s.number,
      correctSurahArabicName: s.name,
      ayahNumberInSurah: ayahN,
      totalAyahsInSurah: s.numberOfAyahs,
      revelationType: s.revelationType,
      choices: shuffled,
      audioUrl: proxiedAudioUrl(audioAyah.audio),
      reciterName: reciter.name,
      isContinueMode: true,
    };
  } catch {
    return null;
  }
}

/** Build a single classic "name the surah" question for the given surah. */
async function buildSurahQuestion(
  s: Surah,
  difficulty: Difficulty,
  allChoices: Choice[],
): Promise<Question | null> {
  const ayahNum = pickAyahNumber(s.numberOfAyahs, difficulty);
  const reciter = pickRandomReciter();
  try {
    const [textAyah, audioAyah] = await Promise.all([
      getAyahText(s.number, ayahNum),
      getRandomAyahAudio(s.number, ayahNum, reciter.id),
    ]);
    const correct: Choice = { englishName: s.englishName, surahNumber: s.number };
    return {
      arabicText: textAyah.text,
      correctSurahName: s.englishName,
      correctChoiceId: s.englishName,
      correctSurahNumber: s.number,
      correctSurahArabicName: s.name,
      ayahNumberInSurah: ayahNum,
      totalAyahsInSurah: s.numberOfAyahs,
      revelationType: s.revelationType,
      choices: buildChoices(correct, allChoices),
      audioUrl: proxiedAudioUrl(audioAyah.audio),
      reciterName: reciter.name,
    };
  } catch {
    return null;
  }
}

async function buildQuestionsFromApi(difficulty: Difficulty, style: PlayStyle): Promise<Question[]> {
  const surahs = await getSurahs();
  // Exclude Al-Fatiha (surah 1) — too well-known to be a fair quiz item.
  const pool = poolForDifficulty(surahs, difficulty).filter(s => s.number !== 1);

  // Distractors come from the SAME difficulty pool — otherwise hard mode
  // would show easy surah names as decoys, breaking the difficulty contract.
  const allChoices: Choice[] = pool.map(s => ({ englishName: s.englishName, surahNumber: s.number }));

  // Pick a small headroom over TOTAL_QUESTIONS — enough to cover the rare
  // failed build, but small enough that loading stays fast.
  const SAMPLE = TOTAL_QUESTIONS + 3;
  const sample: Surah[] = [];
  const usedIdx = new Set<number>();
  while (sample.length < SAMPLE && usedIdx.size < pool.length) {
    const i = getRandomInt(0, pool.length - 1);
    if (usedIdx.has(i)) continue;
    usedIdx.add(i);
    sample.push(pool[i]);
  }

  // For "mix" mode, alternate styles across the sample so we end up with
  // roughly half-and-half even if some questions fail to build.
  const styleFor = (idx: number): "surah" | "next" => {
    if (style === "surah") return "surah";
    if (style === "next") return "next";
    return idx % 2 === 0 ? "surah" : "next";
  };

  // Build in small concurrent batches — alquran.cloud 502s under burst load
  // if we fire all ~80 fetches at once. Stop as soon as we have enough.
  const valid: Question[] = [];
  // 5 concurrent question-builds matches the upstream concurrency semaphore
  // in the audio proxy (4) plus its in-flight dedupe — keeps cold loads
  // ~40% faster than the old BATCH=3 without tripping the 502 burst.
  const BATCH = 5;
  for (let i = 0; i < sample.length && valid.length < TOTAL_QUESTIONS; i += BATCH) {
    const batch = sample.slice(i, i + BATCH);
    const built = await Promise.all(batch.map((s, j) => {
      const kind = styleFor(i + j);
      return kind === "next"
        ? buildContinueQuestion(s, pool, difficulty)
        : buildSurahQuestion(s, difficulty, allChoices);
    }));
    for (const q of built) if (q) valid.push(q);
  }

  if (valid.length < 5) throw new Error("Not enough ayahs loaded");
  // Shuffle so "mix" doesn't always alternate in the same pattern.
  return valid.slice(0, TOTAL_QUESTIONS).sort(() => Math.random() - 0.5);
}

function buildFallbackQuestions(): Question[] {
  return FALLBACK_QUESTIONS.map(q => ({
    ...q,
    correctChoiceId: q.correctSurahName,
    choices: buildChoices(
      { englishName: q.correctSurahName, surahNumber: q.correctSurahNumber },
      FALLBACK_POOL,
    ),
  })).sort(() => Math.random() - 0.5);
}

function parseDifficulty(search: string): Difficulty {
  const params = new URLSearchParams(search);
  const v = params.get("difficulty");
  if (v === "easy" || v === "normal" || v === "hard") return v;
  return "normal";
}

function parseStyle(search: string, difficulty: Difficulty): PlayStyle {
  const params = new URLSearchParams(search);
  const v = params.get("style");
  if (v === "surah" || v === "next" || v === "mix") return v;
  // Back-compat: legacy /play?difficulty=hard URLs (with no style) default
  // to "next" so the original Hafiz Mode behavior is preserved; other
  // difficulties default to the classic surah-guessing game.
  return difficulty === "hard" ? "next" : "surah";
}

export default function Play() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const difficulty = parseDifficulty(search);
  const playStyle = parseStyle(search, difficulty);
  const t = useT();
  const lang = useLang();

  const [phase, setPhase] = useState<"loading" | "playing" | "done" | "error">("loading");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  // Raw count of correct answers, ignoring the hint penalty. Stored
  // separately so the leaderboard's `correctAnswers` field still reflects
  // accuracy while `score` reflects performance after penalties.
  const [correctCount, setCorrectCount] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);

  // Translation-hint state (per question)
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintError, setHintError] = useState(false);
  // True only when the user explicitly tapped "Show Hint" BEFORE answering.
  // The auto-fetch that runs after the user picks an answer (so the review
  // card has a translation ready) does NOT flip this — that's not "using a
  // hint", that's just showing the answer. Half-point penalty is applied
  // only when this is true and the answer was correct.
  const [hintUsedThisQuestion, setHintUsedThisQuestion] = useState(false);

  // End-of-quiz state
  const [playerName, setPlayerName] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    buildQuestionsFromApi(difficulty, playStyle)
      .then(qs => {
        if (cancelled) return;
        setQuestions(qs);
        setPhase("playing");
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("[QuranQuiz] buildQuestionsFromApi failed:", err);
        setQuestions(buildFallbackQuestions());
        setUsedFallback(true);
        setPhase("playing");
      });
    return () => { cancelled = true; };
  }, [difficulty, playStyle]);

  const submitScore = async () => {
    const name = playerName.trim().slice(0, 20);
    if (!name) return;
    setSaveStatus("saving");

    // Check current top score for this difficulty BEFORE saving, so we can
    // detect whether the player just set a new high score.
    let prevTop = 0;
    try {
      const topRes = await fetch(`/api/leaderboard?gameMode=surah&difficulty=${difficulty}&limit=1`);
      if (topRes.ok) {
        const topData = await topRes.json();
        const top = topData.entries?.[0];
        if (top && typeof top.score === "number") prevTop = top.score;
      }
    } catch { /* ignore — treat as no previous top */ }

    try {
      const res = await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerName: name,
          // DB `score` is integer — round half-point penalties up so a
          // 7.5 leaderboard entry stores as 8. `correctAnswers` stays as
          // the raw count of correct picks regardless of hint use.
          score: Math.round(score),
          correctAnswers: correctCount,
          totalQuestions: questions.length,
          gameMode: "surah",
          difficulty,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSaveStatus("saved");

      if (score > prevTop) {
        setIsNewHighScore(true);
        fireHighScoreConfetti();
      }
    } catch {
      setSaveStatus("error");
    }
  };

  /** Copy a shareable message to the clipboard. */
  const handleShare = async () => {
    // Use whatever URL the app is currently served from, so the share link
    // automatically tracks the live domain (including future custom domains
    // or renamed deployments) instead of being hard-coded to one URL.
    const url = typeof window !== "undefined" ? window.location.origin + "/" : "/";
    const msg = `I just scored ${formatScore(score)} on QuranQuiz! 📖 Can you beat my streak? Try it here: ${url}`;
    try {
      await navigator.clipboard.writeText(msg);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // Fallback for browsers without clipboard access
      try {
        const ta = document.createElement("textarea");
        ta.value = msg;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2500);
      } catch { /* nothing else we can do */ }
    }
  };

  const current = questions[currentIdx];

  // Auto-play audio whenever the current question changes.
  // Browsers may block autoplay until a user gesture is registered on THIS
  // page — the navigation click from /home doesn't always count by the time
  // the audio buffer finishes loading. If play() rejects, we arm a one-time
  // listener that retries on the next pointer/keyboard/touch interaction so
  // audio starts the instant the user taps anywhere (an answer, hint, etc).
  useEffect(() => {
    if (phase !== "playing" || !current) return;
    const a = audioRef.current;
    if (!a) return;
    a.src = current.audioUrl;
    a.currentTime = 0;
    setAudioLoading(true);

    let disposed = false;
    let playing = false;
    const cleanups: Array<() => void> = [];

    const disarm = () => {
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
    };

    const tryPlay = () => {
      if (disposed || playing) return Promise.resolve();
      const p = a.play();
      if (!p || typeof p.then !== "function") {
        playing = true;
        disarm();
        return Promise.resolve();
      }
      return p
        .then(() => { playing = true; disarm(); })
        .catch((err) => {
          // NotAllowedError = autoplay-policy block. Listener stays armed so
          // the next user gesture (anywhere on the page) retries.
          if (err && err.name !== "NotAllowedError") disarm();
        });
    };

    const armRetry = () => {
      const events: Array<keyof DocumentEventMap> = [
        "pointerdown", "touchstart", "keydown", "click",
      ];
      const handler = () => { tryPlay(); };
      events.forEach((ev) => {
        const opts: AddEventListenerOptions = { capture: true };
        document.addEventListener(ev, handler, opts);
        cleanups.push(() => document.removeEventListener(ev, handler, opts));
      });
    };

    // Arm the gesture-retry FIRST so any user tap during the audio-load
    // window — even before play()'s promise rejects — gets captured.
    armRetry();
    tryPlay();

    return () => {
      disposed = true;
      disarm();
      // Just pause — DON'T call load()/removeAttribute("src") here.
      // Doing so triggers an AbortError on the next question's play()
      // call, which silently kills audio mid-quiz. The browser frees
      // the previous buffer automatically when we set a new src on the
      // next render.
      try { a.pause(); } catch { /* element may already be detached */ }
    };
  }, [currentIdx, phase, current]);

  // Final cleanup on full unmount (leaving the /play route) — only here
  // do we fully release the audio resource.
  useEffect(() => {
    return () => {
      const a = audioRef.current;
      if (!a) return;
      try {
        a.pause();
        a.removeAttribute("src");
        a.load();
      } catch { /* no-op */ }
    };
  }, []);

  // Prefetch upcoming audio files so question transitions feel instant.
  // - On initial load: warm cache for the next 3 questions in parallel.
  // - As the user advances: keep a 2-question lookahead.
  // Uses off-DOM Audio() with preload="auto" — the browser issues the GET
  // immediately and stores the response in the HTTP cache. By the time the
  // user taps "Next", the audio is local and plays without buffering.
  useEffect(() => {
    if (phase !== "playing" || questions.length === 0) return;
    const lookahead = currentIdx === 0 ? 3 : 2;
    const preloads: HTMLAudioElement[] = [];
    for (let i = 1; i <= lookahead; i++) {
      const q = questions[currentIdx + i];
      if (!q?.audioUrl) continue;
      const pre = new Audio();
      pre.preload = "auto";
      pre.src = q.audioUrl;
      preloads.push(pre);
    }
    return () => {
      preloads.forEach((pre) => {
        try {
          pre.pause();
          pre.removeAttribute("src");
          pre.load();
        } catch { /* no-op */ }
      });
    };
  }, [currentIdx, phase, questions]);

  const advance = () => {
    // Stop any lingering audio immediately so it can't overlap with the next question.
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setAudioPlaying(false);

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
    const isCorrect = choice === current.correctChoiceId;
    if (isCorrect) {
      // Half-point penalty if the player asked for a translation hint
      // BEFORE answering. Wrong answers get 0 either way.
      const gained = hintUsedThisQuestion ? 0.5 : 1;
      setScore(s => s + gained);
      setCorrectCount(c => c + 1);
      playCorrectSound();
    } else {
      playIncorrectSound();
    }
    // Audio keeps playing; user clicks "Next" when ready.
  };

  /** Internal: actually fetch and render the translation. The `markUsed`
   *  flag controls whether this counts as a "hint used" for scoring. */
  const fetchHint = async (markUsed: boolean) => {
    if (!current) return;
    if (hintText) return; // already shown
    if (markUsed) setHintUsedThisQuestion(true);
    setHintLoading(true);
    setHintError(false);
    try {
      const translation = await getAyahTranslation(
        current.correctSurahNumber,
        current.ayahNumberInSurah,
      );
      if (translation) setHintText(translation);
      else setHintError(true);
    } catch {
      setHintError(true);
    } finally {
      setHintLoading(false);
    }
  };

  /** Fired when the user taps the "Show Hint" button. Counts as a hint use. */
  const handleShowHint = () => fetchHint(true);

  /** Reset hint state whenever the question changes. */
  useEffect(() => {
    setHintText(null);
    setHintError(false);
    setHintLoading(false);
    setHintUsedThisQuestion(false);
  }, [currentIdx]);

  /** Auto-fetch translation as soon as the user picks an answer, so the
   *  post-answer review card has the verse meaning ready to display.
   *  This is NOT a "hint" — the answer is already locked in. */
  useEffect(() => {
    if (!selected) return;
    if (hintText || hintLoading) return;
    fetchHint(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  /** Fire a burst of green + gold confetti for a new high score. */
  const fireHighScoreConfetti = () => {
    const greens = ["#1A5C38", "#2E8054", "#134529"];
    const golds = ["#C9A84C", "#E0BE5A", "#B89733"];
    const colors = [...greens, ...golds];
    // Two angled bursts for a richer effect
    confetti({ particleCount: 120, spread: 70, startVelocity: 55, origin: { x: 0.2, y: 0.7 }, colors });
    confetti({ particleCount: 120, spread: 70, startVelocity: 55, origin: { x: 0.8, y: 0.7 }, colors });
    // A follow-up gentle shower
    window.setTimeout(() => {
      confetti({ particleCount: 80, spread: 100, startVelocity: 35, origin: { x: 0.5, y: 0.4 }, colors });
    }, 250);
  };

  const handleAudioEnded = () => {
    setAudioPlaying(false);
    // No auto-advance — the player presses "Next" themselves so they can
    // take their time reading the revealed answer and translation.
  };

  const handleRestart = () => {
    setPhase("loading");
    setScore(0);
    setCorrectCount(0);
    setCurrentIdx(0);
    setSelected(null);
    setHintUsedThisQuestion(false);
    buildQuestionsFromApi(difficulty, playStyle)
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
        <p className="text-sm">{t("loadingQuiz")}</p>
      </div>
    );
  }

  // ─── Done screen ─────────────────────────────────────────────────────────
  if (phase === "done") {
    const pct = Math.round((score / questions.length) * 100);
    const emoji = pct === 100 ? "🌟" : pct >= 70 ? "🎉" : pct >= 40 ? "💪" : "📖";
    const msg = pct === 100 ? t("perfectMsg") : pct >= 70 ? t("greatMsg") : pct >= 40 ? t("keepMsg") : t("dontGiveUp");

    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center"
        >
          <div className="text-6xl mb-4">{emoji}</div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-2">{msg}</h1>
          {isNewHighScore && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mx-auto mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-bold"
              style={{
                background: "linear-gradient(90deg, #1A5C38, #C9A84C)",
                color: "#fff",
              }}
            >
              {t("newHighScore")}
            </motion.div>
          )}
          <p className="text-lg text-muted-foreground mb-2">
            {t("youScored")} <span className="text-primary font-bold text-2xl">{formatScore(score)}</span>
            <span className="text-muted-foreground"> / {questions.length}</span>
          </p>
          <p className="text-xs uppercase tracking-wider text-muted-foreground mb-7">
            {t("difficulty")}: {difficulty === "hard" ? t("hardLabel") : difficulty === "easy" ? t("easyLabel") : t("normalLabel")}
          </p>

          {/* Save-to-leaderboard block */}
          {saveStatus !== "saved" ? (
            <form
              onSubmit={(e) => { e.preventDefault(); submitScore(); }}
              className="flex flex-col gap-2.5 mb-4"
            >
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={20}
                placeholder={t("yourName")}
                className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              />
              <button
                type="submit"
                disabled={!playerName.trim() || saveStatus === "saving"}
                className="w-full inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-primary text-primary-foreground font-semibold text-base shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trophy className="w-4 h-4" />
                {saveStatus === "saving" ? t("saving") : t("saveToLeaderboard")}
              </button>
              {saveStatus === "error" && (
                <p className="text-xs text-red-600">{t("saveError")}</p>
              )}
            </form>
          ) : (
            <div className="mb-4 p-3 rounded-xl bg-primary/10 text-primary text-sm font-medium">
              {t("savedToLeaderboard")}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <button
              onClick={handleShare}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-3 rounded-full border-2 border-primary/40 text-primary font-semibold text-base bg-primary/5 hover:bg-primary/10 active:scale-[0.98] transition-all"
            >
              <Share2 className="w-4 h-4" />
              {shareCopied ? t("linkCopied") : t("challengeFriend")}
            </button>
            <button
              onClick={() => setLocation("/leaderboard")}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-3 rounded-full border border-border text-foreground font-medium text-base hover:bg-muted/50 active:scale-[0.98] transition-all"
            >
              <Trophy className="w-4 h-4" />
              {t("viewLeaderboard")}
            </button>
            <button
              onClick={handleRestart}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-3 rounded-full border border-border text-foreground font-medium text-base hover:bg-muted/50 active:scale-[0.98] transition-all"
            >
              <RotateCw className="w-4 h-4" />
              {t("playAgain")}
            </button>
            <button
              onClick={() => setLocation("/")}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-3 rounded-full text-muted-foreground font-medium text-sm hover:text-foreground active:scale-[0.98] transition-all"
            >
              <HomeIcon className="w-4 h-4" />
              {t("home")}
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

        {/* Top bar: exit + progress + score.
            Exit button confirms before bailing so the user doesn't lose
            their in-progress quiz with an accidental tap. */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t("exitConfirm"))) {
                setLocation("/");
              }
            }}
            aria-label={t("exitQuiz")}
            title={t("exitQuiz")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary hover:bg-primary/5 active:scale-[0.97] transition-all text-sm font-medium"
          >
            <LogOut className="w-4 h-4 rtl:rotate-180" />
            <span className="hidden sm:inline">{t("exitQuiz")}</span>
          </button>
          <span className="text-sm font-medium text-muted-foreground">
            {t("questionLabel")} <span className="text-foreground font-bold">{currentIdx + 1}</span> {t("of")} {questions.length}
          </span>
          <span className="text-sm font-semibold px-3 py-1 rounded-full bg-primary/10 text-primary">
            {t("score")}: {formatScore(score)}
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
            {t("offlineMode")}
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
                  {audioLoading ? t("loadingAyah") : t("whichSurah")}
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
                  {audioLoading
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <Volume2 className={`w-3.5 h-3.5 ${audioPlaying ? "animate-pulse" : ""}`} />}
                </button>
              </div>
              {/* In Hafiz Mode this shows the ayah currently being recited;
                  the challenge is still to pick the NEXT ayah below. */}
              <p
                dir="rtl"
                lang="ar"
                style={{ fontSize: current.isContinueMode ? "2.25rem" : "3rem" }}
                className="leading-[1.9] text-foreground text-center font-arabic"
              >
                {current.arabicText}
              </p>
              {current.reciterName && (
                <p className="text-xs text-muted-foreground text-center mt-4">
                  {t("recitedBy")} <span className="text-foreground font-medium">{current.reciterName}</span>
                </p>
              )}

              {/* Show-Hint button + revealed translation */}
              <div className="mt-5 flex flex-col items-center gap-2">
                {!hintText && !hintLoading && !hintError && !selected && !current.isContinueMode && (
                  <button
                    onClick={handleShowHint}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border border-border text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {t("showHint")}
                    <span className="text-[10px] opacity-70">{t("hintCost")}</span>
                  </button>
                )}
                {hintLoading && (
                  <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {t("loadingTranslation")}
                  </span>
                )}
                {hintError && !hintText && (
                  <span className="text-xs text-muted-foreground">{t("translationError")}</span>
                )}
                {hintText && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="w-full mt-1 px-4 py-3 rounded-lg bg-primary/5 border border-primary/15"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-primary font-semibold mb-1 text-center">
                      {t("translationTitle")}
                    </p>
                    <p lang="en" dir="ltr" className="text-sm text-foreground text-center leading-relaxed italic">
                      "{hintText}"
                    </p>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Hafiz Mode prompt — tells the player what they're picking */}
            {current.isContinueMode && (
              <p className="text-center text-sm text-muted-foreground mb-3">
                {t("continuePrompt")}
              </p>
            )}

            {/* Choices — taller for mobile touch targets.
                In Hafiz Mode, choices stack one-per-row so the Arabic ayah
                text has enough width to wrap nicely. */}
            <div className={current.isContinueMode ? "grid grid-cols-1 gap-3" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
              {current.choices.map((choice) => {
                const isCorrect = choice.englishName === current.correctChoiceId;
                const isSelected = selected === choice.englishName;
                const revealed = selected !== null;
                const displayName = getSurahDisplayName(choice.surahNumber, choice.englishName, lang);

                let style = "border-border hover:border-primary hover:bg-primary/5 bg-card text-foreground";
                let icon = null;
                if (revealed) {
                  if (isCorrect) {
                    style = "border-primary bg-primary text-primary-foreground";
                    icon = <Check className="w-5 h-5" />;
                  } else if (isSelected) {
                    style = "border-destructive bg-destructive text-white";
                    icon = <X className="w-5 h-5" />;
                  } else {
                    style = "border-border/50 bg-muted/20 text-muted-foreground opacity-60";
                  }
                }

                return (
                  <button
                    key={choice.englishName}
                    onClick={() => handleChoice(choice.englishName)}
                    disabled={revealed}
                    className={`w-full min-h-[60px] px-5 py-5 rounded-xl border-2 font-semibold flex items-center justify-between gap-3 transition-all active:scale-[0.98] disabled:cursor-not-allowed ${style}`}
                  >
                    {current.isContinueMode && choice.arabicText ? (
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-xl sm:text-2xl text-right leading-loose flex-1"
                      >
                        {choice.arabicText}
                      </span>
                    ) : (
                      <span className={`text-left text-base sm:text-lg ${lang !== "en" ? "font-arabic text-xl" : ""}`}>
                        {displayName}
                      </span>
                    )}
                    {icon}
                  </button>
                );
              })}
            </div>

            {/* ── Post-answer Surah Info card ─────────────────────────────
                Shown after the user picks an answer. Surfaces:
                - the surah name (English + Arabic),
                - the verse position ("Verse X of Y"),
                - revelation place (Meccan/Medinan), and
                - the English translation of the ayah they just heard.
                Helps the user actually learn from each question. */}
            {selected && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="mt-5 rounded-2xl border border-border bg-card overflow-hidden"
              >
                {/* Surah header */}
                <div className="px-5 py-4 border-b border-border bg-primary/5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BookOpen className="w-5 h-5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-base sm:text-lg font-bold text-foreground truncate">
                          {getSurahDisplayName(current.correctSurahNumber, current.correctSurahName, lang)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("surahLabel")} {current.correctSurahNumber} · {t("verseLabel")} {current.ayahNumberInSurah} {t("of")} {current.totalAyahsInSurah}
                        </p>
                      </div>
                    </div>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-2xl sm:text-3xl text-primary leading-none shrink-0"
                    >
                      {current.correctSurahArabicName}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 text-xs">
                    <MapPin className="w-3.5 h-3.5" style={{ color: "#C9A84C" }} />
                    <span className="text-muted-foreground">
                      {current.revelationType === "Medinan" ? t("revealedMedinan") : t("revealedMeccan")}
                    </span>
                  </div>
                </div>

                {/* Translation */}
                <div className="px-5 py-4">
                  <p className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: "#C9A84C" }}>
                    {t("translationTitle")}
                  </p>
                  {hintLoading && !hintText ? (
                    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {t("loadingTranslation")}
                    </span>
                  ) : hintText ? (
                    <p lang="en" dir="ltr" className="text-sm sm:text-base text-foreground leading-relaxed italic">
                      "{hintText}"
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("translationError")}</p>
                  )}
                </div>
              </motion.div>
            )}

            {/* Next button + listening status — appear after answer */}
            {selected && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="mt-4 mb-2 flex flex-col items-center gap-2"
              >
                {audioPlaying && (
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground text-center">
                    <Volume2 className="w-3.5 h-3.5 text-primary animate-pulse shrink-0" />
                    <span className="truncate">{t("listeningToFullAyah")}</span>
                  </span>
                )}
                <button
                  onClick={advance}
                  className="w-full sm:w-auto sm:min-w-[14rem] min-h-[56px] px-6 py-4 rounded-xl bg-primary text-primary-foreground font-bold text-base shadow-lg shadow-primary/25 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  {currentIdx + 1 >= questions.length ? t("seeResults") : t("nextQuestion")}
                  <ChevronRight className="w-5 h-5 rtl:rotate-180" />
                </button>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Hidden audio element — persists across question changes so recitation plays through feedback */}
        <audio
          ref={audioRef}
          preload="auto"
          onPlay={() => { setAudioPlaying(true); setAudioLoading(false); }}
          onPause={() => setAudioPlaying(false)}
          onEnded={handleAudioEnded}
          onWaiting={() => setAudioLoading(true)}
          onCanPlay={(e) => {
            setAudioLoading(false);
            // If we set a src but the initial .play() raced with loading,
            // start playback now that the browser is ready.
            const a = e.currentTarget;
            if (a.paused && a.currentTime === 0) {
              a.play().catch(() => {});
            }
          }}
          onError={() => { setAudioPlaying(false); setAudioLoading(false); }}
        />
      </div>
    </div>
  );
}
