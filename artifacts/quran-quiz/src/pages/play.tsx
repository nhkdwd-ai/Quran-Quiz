import { useEffect, useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Pause, SkipForward, Loader2, CheckCircle2, XCircle,
  AlertCircle, Lightbulb, Volume2, MapPin, BookOpen, Share2, Sparkles,
} from "lucide-react";
import {
  getSurahs, getRandomAyahAudio, getAyahText, proxiedAudioUrl,
  getAyahTranslation, markDailyChallengeAsDone,
  recordMistake, reduceMistake, getMistakes, updateStreak,
  unlockAchievement, recordGameResult, ACHIEVEMENTS,
  RECITERS, getRandomInt, getRandomItems, filterSurahsByJuz,
  getRandomSurahWeighted, getSimilarReciters, SURAH_TO_JUZ, CLIP_SECONDS,
  createSeededRandom, generateChallengeSeed, seededInt, seededItems, seededSurahWeighted,
  getMistakeWeightedPool, getConfusionTwins,
  type Surah, type AyahResponse, type Difficulty, type JuzFilter,
} from "@/lib/quran-api";
import { toPng } from "html-to-image";
import ShareCard from "@/components/ShareCard";
import { recordReadingSession, recordActivityDay } from "@/hooks/useQFUser";
import { useXP, getXPProgress } from "@/hooks/useXP";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCreateScore } from "@workspace/api-client-react";
import { type CreateScoreBodyGameMode } from "@workspace/api-client-react/src/generated/api.schemas";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GameMode = "surah" | "reciter" | "both" | "continue";

interface Option {
  id: string | number;
  label: string;
  arabicLabel?: string;
}

interface CurrentQuestion {
  ayah: AyahResponse;
  options: Option[];
  correctOptionId: string | number;
  surahName: string;
  surahArabicName: string;
  reciterName: string;
  reciterId: string;
  juzNumber: number;
  revelationType: string;
}

const HINT_COST = 3;
const MORE_VERSE_COST = 3;

export default function PlayGame() {
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const mode = (searchParams.get("mode") || "surah") as GameMode;
  const difficulty = (searchParams.get("difficulty") || "normal") as Difficulty;
  const juzFilter = (searchParams.get("juz") || "all") as JuzFilter;
  const isDaily = searchParams.get("daily") === "true";
  const isWeak = searchParams.get("weak") === "true";
  const isTraining = searchParams.get("training") === "true";
  const TOTAL_QUESTIONS = isDaily ? 5 : 10;

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<CurrentQuestion | null>(null);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [correctCount, setCorrectCount] = useState(0);

  // Hints
  const [hintJuzUsed, setHintJuzUsed] = useState(false);
  const [hintMakkiUsed, setHintMakkiUsed] = useState(false);
  const [hintJuzValue, setHintJuzValue] = useState<number | null>(null);
  const [hintMakkiValue, setHintMakkiValue] = useState<string | null>(null);

  // More verse
  const [moreVerseCount, setMoreVerseCount] = useState(0);
  const [moreVerseLoading, setMoreVerseLoading] = useState(false);
  const [nextAyahNum, setNextAyahNum] = useState<number | null>(null);

  // Post-answer: continue listening to next verse(s)
  const [postAnswerVerseNum, setPostAnswerVerseNum] = useState<number | null>(null);
  const [postAnswerLoading, setPostAnswerLoading] = useState(false);

  // Post-answer coaching insights
  const [confusionInsight, setConfusionInsight] = useState<string | null>(null);

  // Arabic text shown live while the clip plays (read-along)
  const [currentAyahArabic, setCurrentAyahArabic] = useState<string | null>(null);
  const [currentAyahQuranComUrl, setCurrentAyahQuranComUrl] = useState<string>("");

  // Ayah translation shown after answering
  const [ayahTranslation, setAyahTranslation] = useState<string | null>(null);
  const [translationLoading, setTranslationLoading] = useState(false);

  // Hafiz/hard mode — progressive reveal starting from initial 12s clip
  const [revealedSeconds, setRevealedSeconds] = useState(CLIP_SECONDS[difficulty] || 12);
  const [hearMoreCount, setHearMoreCount] = useState(0);
  const HEARDLE_STEP = 2; // seconds added per press
  const HEARDLE_MAX = CLIP_SECONDS.hard + 8; // 20s max (4 reveals past initial 12s)

  // Newly unlocked achievements to show in game-over screen
  const [newAchievements, setNewAchievements] = useState<string[]>([]);

  // Per-game question result tracking (for share card)
  const [questionResults, setQuestionResults] = useState<boolean[]>([]);
  // XP state for game-over screen
  const [xpGain, setXpGain] = useState(0);
  const [leveledUp, setLeveledUp] = useState(false);
  const [newLevel, setNewLevel] = useState(1);
  const [shareCopied, setShareCopied] = useState(false);

  const { xp, addXP, level, levelName, progress } = useXP();
  const createScore = useCreateScore();
  // Challenge / seed
  const challengerScore = parseInt(searchParams.get("challengerScore") ?? "0", 10) || 0;
  const seedRef = useRef<string>(searchParams.get("seed") ?? generateChallengeSeed());
  const seededRngRef = useRef<() => number>(createSeededRandom(seedRef.current));
  const shareCardRef = useRef<HTMLDivElement>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const surahsRef = useRef<Surah[]>([]);
  const gameStartTimeRef = useRef<number>(Date.now());
  const playedVersesRef = useRef<Array<{ surah: number; ayah: number }>>([]);
  const clipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Sound effects (Web Audio API, no external files) ──────────────────────
  const playAnswerSound = (correct: boolean) => {
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      if (correct) {
        // Ascending three-note chime: C5 → E5 → G5
        [[523.25, 0], [659.25, 0.13], [783.99, 0.26]].forEach(([freq, t]) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, ctx.currentTime + t);
          g.gain.setValueAtTime(0, ctx.currentTime + t);
          g.gain.linearRampToValueAtTime(0.22, ctx.currentTime + t + 0.03);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.28);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(ctx.currentTime + t);
          osc.stop(ctx.currentTime + t + 0.3);
        });
      } else {
        // Low descending thud
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(190, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(85, ctx.currentTime + 0.2);
        g.gain.setValueAtTime(0.28, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch { /* silently fail */ }
  };

  const vibrateDevice = (correct: boolean) => {
    try { navigator.vibrate?.(correct ? 50 : [80, 50, 100]); } catch {}
  };
  // Stale-request guard: only the latest generateQuestion call may update state
  const genIdRef = useRef(0);
  // Ensure init only ever fires once
  const initDoneRef = useRef(false);
  // Prevent handleNext from firing concurrently (double-tap / fast click)
  const isTransitioningRef = useRef(false);

  useEffect(() => { surahsRef.current = surahs; }, [surahs]);

  // Fetch Arabic text of the current ayah for read-along display
  useEffect(() => {
    if (!currentQuestion) return;
    setCurrentAyahArabic(null);
    const surahNum = currentQuestion.ayah.surah.number;
    const ayahInSurah = currentQuestion.ayah.numberInSurah || currentQuestion.ayah.number;
    setCurrentAyahQuranComUrl(`https://quran.com/${surahNum}/${ayahInSurah}`);
    getAyahText(surahNum, ayahInSurah).then(data => {
      setCurrentAyahArabic((data as any).text ?? null);
    }).catch(() => {});
  }, [currentQuestion]);

  // Set audio src + autoplay + clip timer whenever question changes
  useEffect(() => {
    if (!currentQuestion || !audioRef.current) return;
    const audio = audioRef.current;
    audio.src = proxiedAudioUrl(currentQuestion.ayah.audio);
    audio.load();
    audio.play().catch(() => {});

    // Hard mode: pause after 12 s
    // Heardle mode: pause after initial 2 s (further reveals handled separately)
    const clipSecs = CLIP_SECONDS[difficulty];
    if (clipSecs > 0) {
      if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
      clipTimerRef.current = setTimeout(() => {
        audio.pause();
      }, clipSecs * 1000);
    }

    return () => {
      if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
    };
  }, [currentQuestion, difficulty]);

  // Hafiz/hard: when revealedSeconds increases, resume audio for HEARDLE_STEP more seconds
  useEffect(() => {
    if (difficulty !== "hard" || !audioRef.current || isAnswered || revealedSeconds === CLIP_SECONDS.hard) return;
    const audio = audioRef.current;
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
    if (revealedSeconds >= HEARDLE_MAX) {
      // Full clip unlocked — play with no timer
      audio.play().catch(() => {});
    } else {
      audio.play().catch(() => {});
      clipTimerRef.current = setTimeout(() => {
        audio.pause();
      }, HEARDLE_STEP * 1000);
    }
  }, [revealedSeconds]); // eslint-disable-line react-hooks/exhaustive-deps

  const generateQuestion = useCallback(async (surahsList: Surah[]) => {
    // Claim this generation slot — any previous pending call is now stale
    const myGenId = ++genIdRef.current;

    setLoading(true);
    setSelectedOption(null);
    setIsAnswered(false);
    setAudioProgress(0);
    setLoadError(false);
    setHintJuzUsed(false);
    setHintMakkiUsed(false);
    setHintJuzValue(null);
    setHintMakkiValue(null);
    setMoreVerseCount(0);
    setNextAyahNum(null);
    setPostAnswerVerseNum(null);
    setPostAnswerLoading(false);
    setRevealedSeconds(CLIP_SECONDS[difficulty] || 12);
    setHearMoreCount(0);
    setAyahTranslation(null);
    setTranslationLoading(false);
    setConfusionInsight(null);

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }

    // Choose question pool based on mode
    let pool: Surah[];
    if (isTraining) {
      // Training: mistake-weighted pool + neighboring surahs for context
      const trainingPool = getMistakeWeightedPool(surahsList);
      pool = trainingPool.length >= 4 ? trainingPool : surahsList;
    } else if (isWeak) {
      const mistakes = getMistakes();
      const weakSurahs = surahsList.filter(s => (mistakes[s.number] ?? 0) > 0);
      pool = weakSurahs.length >= 4 ? weakSurahs : surahsList;
    } else {
      const filtered = filterSurahsByJuz(surahsList, juzFilter);
      pool = filtered.length > 0 ? filtered : surahsList;
    }

    const rng = seededRngRef.current;
    let attempts = 0;
    while (attempts < 3) {
      try {
        const targetSurah = seededSurahWeighted(pool, rng);
        const maxAyah = mode === "continue"
          ? targetSurah.numberOfAyahs - 1
          : targetSurah.numberOfAyahs;
        // Hafiz mode + Training: pick from anywhere in the surah (full range = harder)
        // Easy/Normal: cap at ayah 20 so the clip is from a recognisable part
        const ayahCap = (difficulty === "hard" || isTraining) ? maxAyah : Math.min(maxAyah, 20);
        const targetAyahNum = seededInt(1, Math.max(1, ayahCap), rng);
        const targetReciter = RECITERS[seededInt(0, RECITERS.length - 1, rng)];

        const ayahData = await getRandomAyahAudio(targetSurah.number, targetAyahNum, targetReciter.id);
        if (!ayahData?.audio) { attempts++; continue; }

        const juz = SURAH_TO_JUZ[targetSurah.number] ?? 1;
        let options: Option[] = [];
        let correctOptionId: string | number = "";

        if (mode === "surah") {
          correctOptionId = targetSurah.number;

          // Build wrong-option pool — always include confusion twins when they exist
          const twinNums = getConfusionTwins(targetSurah.number);
          const twinSurahs = twinNums
            .map(n => surahsList.find(s => s.number === n))
            .filter((s): s is Surah => !!s);
          const nonTwins = pool.filter(s => s.number !== targetSurah.number && !twinNums.includes(s.number));

          // Fill: up to 1 twin + remaining randoms (or all randoms if no twins)
          const twinSlot = twinSurahs.length > 0
            ? [twinSurahs[seededInt(0, twinSurahs.length - 1, rng)]]
            : [];
          const fillCount = 3 - twinSlot.length;
          const fillers = seededItems(nonTwins, fillCount, rng);
          const others = [...twinSlot, ...fillers];

          options = seededItems([targetSurah, ...others].map(s => ({
            id: s.number, label: s.englishName, arabicLabel: s.name,
          })), 4, rng);

          // Compute the confusion insight to show after answering
          if (twinSurahs.length > 0) {
            const twinNames = twinSurahs.map(s => s.englishName).join(" & ");
            setConfusionInsight(`⚠️ Similar wording to ${twinNames} — a common mix-up`);
          }

        } else if (mode === "reciter") {
          correctOptionId = targetReciter.id;
          // Pick 3 wrong reciters — prefer similar-sounding ones for harder questions
          const similar = getSimilarReciters(targetReciter.id);
          const dissimilar = RECITERS.filter(r => r.id !== targetReciter.id && !similar.find(s => s.id === r.id));
          const wrongPool = [...similar, ...dissimilar];
          const others = seededItems(wrongPool, 3, rng);
          options = seededItems([targetReciter, ...others].map(r => ({
            id: r.id, label: r.name,
          })), 4, rng);

        } else if (mode === "both") {
          correctOptionId = `${targetSurah.number}__${targetReciter.id}`;
          const wrongOptions: Option[] = [];
          const usedIds = new Set([correctOptionId]);
          const similarReciters = getSimilarReciters(targetReciter.id);

          // Strategy: mix same-reciter-diff-surah, diff-reciter-same-surah, fully-random
          const strategies = [
            // Same reciter, different surah
            () => {
              const wS = seededSurahWeighted(pool, rng);
              return { surah: wS, reciter: targetReciter };
            },
            // Same surah, different reciter (prefer similar-sounding)
            () => {
              const pool2 = similarReciters.length > 0 ? similarReciters : RECITERS.filter(r => r.id !== targetReciter.id);
              const wR = pool2[seededInt(0, pool2.length - 1, rng)];
              return { surah: targetSurah, reciter: wR };
            },
            // Fully random
            () => {
              const wS = seededSurahWeighted(pool, rng);
              const wR = RECITERS[seededInt(0, RECITERS.length - 1, rng)];
              return { surah: wS, reciter: wR };
            },
          ];

          let tries = 0;
          while (wrongOptions.length < 3 && tries < 30) {
            tries++;
            const { surah: wS, reciter: wR } = strategies[wrongOptions.length % strategies.length]();
            const wId = `${wS.number}__${wR.id}`;
            if (!usedIds.has(wId)) {
              usedIds.add(wId);
              wrongOptions.push({ id: wId, label: `${wS.englishName} — ${wR.name}`, arabicLabel: wS.name });
            }
          }
          options = seededItems([{
            id: correctOptionId,
            label: `${targetSurah.englishName} — ${targetReciter.name}`,
            arabicLabel: targetSurah.name,
          }, ...wrongOptions], 4, rng);

        } else if (mode === "continue") {
          // Fetch next ayah text as the correct answer
          const nextAyah = await getAyahText(targetSurah.number, targetAyahNum + 1);
          correctOptionId = `${targetSurah.number}:${targetAyahNum + 1}`;
          setNextAyahNum(targetAyahNum + 1);

          // 3 wrong options: random ayahs from other surahs
          const wrongTexts: Option[] = [];
          const usedIds2 = new Set([correctOptionId]);
          let tries2 = 0;
          while (wrongTexts.length < 3 && tries2 < 10) {
            tries2++;
            try {
              const wS = seededSurahWeighted(pool.filter(s => s.number !== targetSurah.number), rng);
              const wA = seededInt(1, Math.min(wS.numberOfAyahs, 20), rng);
              const wId = `${wS.number}:${wA}`;
              if (!usedIds2.has(wId)) {
                usedIds2.add(wId);
                const wText = await getAyahText(wS.number, wA);
                wrongTexts.push({ id: wId, label: wText.text });
              }
            } catch { /* skip */ }
          }
          options = seededItems([{
            id: correctOptionId, label: nextAyah.text,
          }, ...wrongTexts], 4, rng);
        }

        // Guard: if another generateQuestion call started after us, discard this result
        if (genIdRef.current !== myGenId) return;

        setCurrentQuestion({
          ayah: ayahData,
          options,
          correctOptionId,
          surahName: targetSurah.englishName,
          surahArabicName: targetSurah.name,
          reciterName: targetReciter.name,
          reciterId: targetReciter.id,
          juzNumber: juz,
          revelationType: targetSurah.revelationType,
        });
        setLoading(false);
        return;
      } catch {
        attempts++;
      }
    }
    if (genIdRef.current !== myGenId) return;
    setLoadError(true);
    setLoading(false);
  }, [mode, juzFilter, difficulty]);

  useEffect(() => {
    // Only ever run once — prevents React Strict Mode double-fire and stale dep re-runs
    if (initDoneRef.current) return;
    initDoneRef.current = true;
    const init = async () => {
      try {
        const surahsData = await getSurahs();
        setSurahs(surahsData);
        surahsRef.current = surahsData;
        await generateQuestion(surahsData);
      } catch {
        setLoadError(true);
        setLoading(false);
      }
    };
    init();
  }, [generateQuestion]);

  const handleOptionSelect = (optionId: string | number) => {
    if (isAnswered || !currentQuestion) return;
    setSelectedOption(optionId);
    setIsAnswered(true);

    const correct = optionId === currentQuestion.correctOptionId;
    playAnswerSound(correct);
    vibrateDevice(correct);
    setQuestionResults(prev => [...prev, correct]);

    // After a short pause (sound + feedback settle), auto-play the next verse
    if (mode !== "continue") {
      setTimeout(() => { void playNextVerse(); }, 900);
    }

    if (correct) {
      const basePoints = mode === "both" ? 20 : 10;
      const earned = Math.max(0, basePoints);
      setScore(prev => prev + earned);
      setCorrectCount(prev => prev + 1);
    }

    if (audioRef.current) audioRef.current.pause();

    const surahNum = currentQuestion.ayah.surah.number;
    const ayahNum = currentQuestion.ayah.number;
    playedVersesRef.current.push({ surah: surahNum, ayah: ayahNum });
    recordReadingSession(surahNum, ayahNum);

    // Track mistakes for Surah-based modes
    if (mode === "surah" || mode === "both") {
      if (correct) reduceMistake(surahNum);
      else recordMistake(surahNum);
    }

    // Fetch English translation to show in the reveal (fire-and-forget)
    if (mode !== "continue") {
      const ayahInSurah = currentQuestion.ayah.numberInSurah || currentQuestion.ayah.number;
      setTranslationLoading(true);
      getAyahTranslation(surahNum, ayahInSurah).then(text => {
        setAyahTranslation(text);
        setTranslationLoading(false);
      });
    }
  };

  // Award XP when game ends
  useEffect(() => {
    if (!isGameOver || score === 0) return;
    const result = addXP(score);
    setXpGain(score);
    setLeveledUp(result.leveledUp);
    setNewLevel(result.newLevel);
  }, [isGameOver]); // eslint-disable-line react-hooks/exhaustive-deps

  const MODE_SHARE_LABELS: Record<GameMode, string> = {
    surah: "Guess Surah",
    reciter: "Guess Reciter",
    both: "Guess Both",
    continue: "Continue Ayah",
  };

  const DIFF_SHARE_LABELS: Record<string, string> = {
    easy: "Easy", normal: "Normal", hard: "Hafiz Mode",
  };

  const generateShareText = () => {
    const squares = questionResults.map(r => r ? "🟩" : "🟥").join("");
    const accuracy = Math.round((correctCount / TOTAL_QUESTIONS) * 100);
    const modeLabel = MODE_SHARE_LABELS[mode] ?? mode;
    const diffLabel = DIFF_SHARE_LABELS[difficulty] ?? difficulty;
    return [
      `QuranQuiz 🕌 | ${modeLabel} | ${diffLabel}`,
      squares,
      `Score: ${score}pts · ${correctCount}/${TOTAL_QUESTIONS} correct · ${accuracy}% accuracy`,
      `${window.location.origin}`,
    ].join("\n");
  };

  const handleShare = async () => {
    const text = generateShareText();
    try {
      await navigator.clipboard.writeText(text);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // Fallback for browsers that block clipboard
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    }
  };

  // Challenge a Friend
  const challengeUrl = `${window.location.origin}/play?mode=${mode}&difficulty=${difficulty}&juz=${juzFilter}&seed=${seedRef.current}&challengerScore=${score}`;

  const [challengeCopied, setChallengeCopied] = useState(false);
  const handleChallengeShare = async () => {
    try {
      await navigator.clipboard.writeText(challengeUrl);
    } catch {
      const el = document.createElement("textarea");
      el.value = challengeUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setChallengeCopied(true);
    setTimeout(() => setChallengeCopied(false), 2500);
  };

  const [cardDownloading, setCardDownloading] = useState(false);
  const handleDownloadCard = async () => {
    if (!shareCardRef.current) return;
    setCardDownloading(true);
    try {
      const dataUrl = await toPng(shareCardRef.current, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = "quranquiz-result.png";
      link.href = dataUrl;
      link.click();
    } catch { /* silent */ } finally {
      setCardDownloading(false);
    }
  };

  const handleHintJuz = () => {
    if (hintJuzUsed || !currentQuestion) return;
    setHintJuzUsed(true);
    setHintJuzValue(currentQuestion.juzNumber);
    setScore(prev => Math.max(0, prev - HINT_COST));
  };

  const handleHintMakki = () => {
    if (hintMakkiUsed || !currentQuestion) return;
    setHintMakkiUsed(true);
    setHintMakkiValue(currentQuestion.revelationType === "Meccan" ? "Makki" : "Madani");
    setScore(prev => Math.max(0, prev - HINT_COST));
  };

  const handleMoreVerse = async () => {
    if (!currentQuestion || moreVerseLoading || isAnswered) return;
    const surahNum = currentQuestion.ayah.surah.number;
    const surah = surahsRef.current.find(s => s.number === surahNum);
    if (!surah) return;

    const currentAyahInSurah = currentQuestion.ayah.number - (currentQuestion.ayah.surah.number > 1
      ? surahsRef.current.slice(0, surahNum - 1).reduce((a, s) => a + s.numberOfAyahs, 0)
      : 0);
    const nextAyah = (nextAyahNum ?? currentAyahInSurah) + 1;

    if (nextAyah > surah.numberOfAyahs) return;

    setMoreVerseLoading(true);
    try {
      const extra = await getRandomAyahAudio(surahNum, nextAyah, currentQuestion.reciterId);
      if (extra?.audio && audioRef.current) {
        audioRef.current.src = proxiedAudioUrl(extra.audio);
        audioRef.current.load();
        await audioRef.current.play().catch(() => {});
      }
      setNextAyahNum(nextAyah);
      setMoreVerseCount(prev => prev + 1);
    } catch { /* silent */ } finally {
      setMoreVerseLoading(false);
    }
  };

  // Load and play the verse right after the current one — free, no points cost
  const playNextVerse = async (fromAyahNum?: number) => {
    if (!currentQuestion) return;
    const surahNum = currentQuestion.surahNumber;
    const surah = surahsRef.current.find(s => s.number === surahNum);
    if (!surah) return;

    const currentInSurah = currentQuestion.ayah.numberInSurah || currentQuestion.ayah.number;
    const base = fromAyahNum ?? postAnswerVerseNum ?? (nextAyahNum ?? currentInSurah);
    const targetNum = base + 1;

    if (targetNum > surah.numberOfAyahs) return; // already at last ayah

    setPostAnswerLoading(true);
    try {
      const [audioData, arabicData] = await Promise.all([
        getRandomAyahAudio(surahNum, targetNum, currentQuestion.reciterId),
        getAyahText(surahNum, targetNum),
      ]);
      if (audioData?.audio && audioRef.current) {
        audioRef.current.src = proxiedAudioUrl(audioData.audio);
        audioRef.current.load();
        await audioRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      if (arabicData?.text) {
        setCurrentAyahArabic(arabicData.text);
        setCurrentAyahQuranComUrl(`https://quran.com/${surahNum}/${targetNum}`);
      }
      setPostAnswerVerseNum(targetNum);
      setNextAyahNum(targetNum);
    } catch { /* silent */ } finally {
      setPostAnswerLoading(false);
    }
  };

  const handleHearMore = () => {
    if (isAnswered || difficulty !== "hard") return;
    if (revealedSeconds >= HEARDLE_MAX) return; // already at max
    setScore(prev => Math.max(0, prev - MORE_VERSE_COST));
    setHearMoreCount(prev => prev + 1);
    setRevealedSeconds(prev => prev + HEARDLE_STEP);
  };

  const handleNext = async () => {
    // Prevent double-fire (double-tap, fast click, concurrent async calls)
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    try {
      const nextNum = questionNumber + 1;
      if (nextNum < TOTAL_QUESTIONS) {
        setQuestionNumber(nextNum);
        await generateQuestion(surahsRef.current);
      } else {
        const seconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
        const verses = playedVersesRef.current;
        if (verses.length > 0) {
          const ranges = verses.map(v => `${v.surah}:${v.ayah}-${v.surah}:${v.ayah}`).join(",");
          recordActivityDay(Math.max(seconds, 60), ranges);
        }
        if (isDaily) markDailyChallengeAsDone();
        const newStreak = updateStreak();
        recordGameResult(score, correctCount, TOTAL_QUESTIONS);

        // Check achievements
        const unlocked: string[] = [];
        const tryUnlock = (id: string) => { if (unlockAchievement(id)) unlocked.push(id); };
        tryUnlock("first_game");
        if (correctCount === TOTAL_QUESTIONS) tryUnlock("perfect");
        if (difficulty === "hard") tryUnlock("hafiz_mode");
        if (mode === "both" && score >= 100) tryUnlock("both_master");
        if (isWeak) tryUnlock("weak_spots");
        if (isTraining) tryUnlock("trainer");
        if (isDaily) tryUnlock("daily_done");
        if (newStreak >= 3) tryUnlock("streak_3");
        if (newStreak >= 7) tryUnlock("streak_7");
        if (unlocked.length > 0) setNewAchievements(unlocked);

        setIsGameOver(true);
      }
    } finally {
      isTransitioningRef.current = false;
    }
  };

  const toggleAudio = () => {
    if (!audioRef.current) return;
    if (isPlaying) audioRef.current.pause();
    else audioRef.current.play().catch(() => {});
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current?.duration) {
      const p = (audioRef.current.currentTime / audioRef.current.duration) * 100;
      setAudioProgress(isNaN(p) ? 0 : p);
    }
  };

  const submitScore = () => {
    if (!playerName.trim()) return;
    const difficultyValue = difficulty === "easy" ? "easy" : difficulty === "hard" ? "hard" : "normal";
    createScore.mutate(
      { data: { playerName: playerName.trim(), score, totalQuestions: TOTAL_QUESTIONS, correctAnswers: correctCount, gameMode: mode as CreateScoreBodyGameMode, difficulty: difficultyValue } },
      { onSuccess: () => setLocation("/leaderboard") }
    );
  };

  const questionLabel =
    mode === "surah" ? "Guess the Surah" :
    mode === "reciter" ? "Guess the Reciter" :
    mode === "both" ? "Guess Both" :
    "Continue the Ayah";

  const difficultyLabel =
    difficulty === "easy" ? "Easy" :
    difficulty === "hard" ? "Hafiz Mode" : "Normal";

  if (loading && !currentQuestion) {
    return (
      <div className="flex-1 container mx-auto max-w-3xl px-4 py-8 flex flex-col gap-5">
        {/* Header skeleton */}
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-3 w-28 bg-muted/60 rounded-full animate-pulse" />
            <div className="h-7 w-20 bg-muted/60 rounded-full animate-pulse" />
          </div>
          <div className="space-y-2 items-end flex flex-col">
            <div className="h-3 w-24 bg-muted/60 rounded-full animate-pulse" />
            <div className="h-2 w-32 bg-muted/40 rounded-full animate-pulse" />
          </div>
        </div>
        {/* Audio card skeleton */}
        <div className="rounded-2xl bg-card/60 border border-border/40 p-10 flex flex-col items-center gap-5">
          <div className="w-24 h-24 rounded-full bg-primary/10 animate-pulse flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-primary/20 animate-pulse" />
          </div>
          <div className="w-full max-w-md h-2 bg-muted/40 rounded-full overflow-hidden">
            <div className="h-full w-1/3 bg-primary/20 rounded-full animate-pulse" />
          </div>
          <div className="h-3 w-28 bg-muted/40 rounded-full animate-pulse" />
          {/* Arabic text skeleton */}
          <div className="w-full border-t border-border/30 pt-4 space-y-2">
            <div className="h-6 w-4/5 ml-auto bg-muted/40 rounded-full animate-pulse" />
            <div className="h-6 w-3/5 ml-auto bg-muted/30 rounded-full animate-pulse" />
          </div>
        </div>
        {/* Option skeletons */}
        <div className={`grid gap-3 ${mode === "continue" ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}>
          {[0,1,2,3].map(i => (
            <div key={i} className="h-16 rounded-xl bg-muted/30 animate-pulse"
              style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      </div>
    );
  }

  if (loadError && !currentQuestion) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4 text-center">
        <AlertCircle className="w-12 h-12 text-destructive" />
        <p className="text-lg font-semibold">Failed to load</p>
        <p className="text-muted-foreground max-w-sm">Could not fetch audio. Please check your connection and try again.</p>
        <Button onClick={() => generateQuestion(surahsRef.current)}>Try Again</Button>
      </div>
    );
  }

  return (
    <div className="flex-1 container mx-auto max-w-3xl px-4 py-8 md:py-12 flex flex-col">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">{questionLabel}</p>
            <Badge variant="outline" className="text-xs">{difficultyLabel}</Badge>
            {isDaily && (
              <Badge className="text-xs bg-primary/10 text-primary border-primary/30">
                Daily Challenge
              </Badge>
            )}
            {isWeak && (
              <Badge className="text-xs bg-orange-500/10 text-orange-500 border-orange-500/30">
                Weak Spots
              </Badge>
            )}
            {isTraining && (
              <Badge className="text-xs bg-purple-500/10 text-purple-500 border-purple-500/30">
                🧠 Personal Training
              </Badge>
            )}
          </div>
          <span className="text-2xl font-bold text-primary">Score: {score}</span>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-muted-foreground mb-2">
            Question {questionNumber + 1} / {TOTAL_QUESTIONS}
          </p>
          <div className="w-32 h-2 bg-secondary/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${(questionNumber / TOTAL_QUESTIONS) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Audio Player Card */}
      <Card className="border-none shadow-xl bg-card/60 backdrop-blur mb-4 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
        <CardContent className="p-8 md:p-10 flex flex-col items-center relative z-10">
          <div
            className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-6 relative group cursor-pointer"
            onClick={toggleAudio}
          >
            <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-[spin_10s_linear_infinite]" />
            <div className="absolute inset-2 rounded-full border border-primary/40 animate-[spin_15s_linear_infinite_reverse]" />
            {loading ? (
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-10 h-10 text-primary" />
            ) : (
              <Play className="w-10 h-10 text-primary ml-1" />
            )}
          </div>

          <div className="w-full max-w-md h-2 bg-secondary/20 rounded-full overflow-hidden mb-2">
            <div className="h-full bg-primary transition-all duration-100 ease-linear" style={{ width: `${audioProgress}%` }} />
          </div>
          {difficulty === "hard" && !isAnswered && (
            <div className="flex items-center gap-1.5 mt-2 mb-1">
              {Array.from({ length: Math.ceil((HEARDLE_MAX - CLIP_SECONDS.hard) / HEARDLE_STEP) }, (_, i) => {
                const sec = CLIP_SECONDS.hard + (i + 1) * HEARDLE_STEP;
                return (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                      sec <= revealedSeconds ? "bg-primary" : "bg-secondary/30"
                    }`}
                  />
                );
              })}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {difficulty === "hard"
              ? revealedSeconds >= HEARDLE_MAX
                ? "Full clip unlocked"
                : `${revealedSeconds}s clip — hear more to guess`
              : isPlaying ? "Playing..." : "Click to play"}
          </p>

          {mode === "continue" && (
            <p className="mt-3 text-sm text-muted-foreground text-center">
              Listen carefully — which ayah comes <span className="font-semibold text-primary">after</span> this one?
            </p>
          )}

          {/* Read-along Arabic text */}
          {currentAyahArabic && (
            <div className="mt-5 w-full border-t border-border/40 pt-4 space-y-2">
              <p
                dir="rtl"
                lang="ar"
                className="text-xl md:text-2xl leading-loose text-foreground/90 text-right w-full"
                style={{ fontFamily: "'Amiri', 'Noto Naskh Arabic', serif" }}
              >
                {currentAyahArabic}
              </p>
              <div className="flex justify-end">
                <a
                  href={currentAyahQuranComUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary/70 hover:text-primary transition-colors"
                >
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>
                  View on Quran.com
                </a>
              </div>
            </div>
          )}

          <audio
            ref={audioRef}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={handleAudioTimeUpdate}
          />
        </CardContent>
      </Card>

      {/* Hints + More Verse Row */}
      {!isAnswered && currentQuestion && (
        <div className="flex flex-wrap gap-2 mb-5 justify-center">
          {/* Juz hint */}
          <button
            onClick={handleHintJuz}
            disabled={hintJuzUsed}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              hintJuzUsed
                ? "border-primary/30 bg-primary/10 text-primary cursor-default"
                : "border-border hover:border-primary/50 text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {hintJuzUsed ? `Juz ${hintJuzValue}` : `Juz Number (–${HINT_COST}pts)`}
          </button>

          {/* Makki/Madani hint */}
          {mode !== "reciter" && (
            <button
              onClick={handleHintMakki}
              disabled={hintMakkiUsed}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                hintMakkiUsed
                  ? "border-primary/30 bg-primary/10 text-primary cursor-default"
                  : "border-border hover:border-primary/50 text-muted-foreground hover:text-foreground"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {hintMakkiUsed ? hintMakkiValue! : `Makki/Madani (–${HINT_COST}pts)`}
            </button>
          )}

          {/* Hear More (Hafiz/hard mode) */}
          {difficulty === "hard" && mode !== "continue" && (
            <button
              onClick={handleHearMore}
              disabled={revealedSeconds >= HEARDLE_MAX}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                revealedSeconds >= HEARDLE_MAX
                  ? "border-primary/30 bg-primary/10 text-primary cursor-default"
                  : "border-border hover:border-emerald-500/50 text-muted-foreground hover:text-emerald-500"
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {revealedSeconds >= HEARDLE_MAX
                ? "Full clip"
                : `Hear +${HEARDLE_STEP}s (–${MORE_VERSE_COST}pts)${hearMoreCount > 0 ? ` ×${hearMoreCount}` : ""}`}
            </button>
          )}

          {/* More verse (non-hard modes) */}
          {difficulty !== "hard" && mode !== "continue" && (
            <button
              onClick={handleMoreVerse}
              disabled={moreVerseLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border hover:border-amber-500/50 text-muted-foreground hover:text-amber-500 transition-all"
            >
              {moreVerseLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
              More Verse (–{MORE_VERSE_COST}pts){moreVerseCount > 0 && ` ×${moreVerseCount}`}
            </button>
          )}

          {(hintJuzUsed || hintMakkiUsed || moreVerseCount > 0 || hearMoreCount > 0) && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground/60">
              <Lightbulb className="w-3 h-3" />
              –{(hintJuzUsed ? HINT_COST : 0) + (hintMakkiUsed ? HINT_COST : 0) + (moreVerseCount + hearMoreCount) * MORE_VERSE_COST}pts used
            </div>
          )}
        </div>
      )}

      {/* Answer Options */}
      <AnimatePresence mode="wait">
        {currentQuestion && !loading && (
          <motion.div
            key={questionNumber}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`grid gap-3 ${mode === "continue" ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}
          >
            {currentQuestion.options.map((option, idx) => {
              const isSelected = selectedOption === option.id;
              const isCorrect = option.id === currentQuestion.correctOptionId;

              let btnClass = "border-border hover:border-primary/50 hover:bg-primary/5";
              let icon = null;

              if (isAnswered) {
                if (isCorrect) {
                  btnClass = "border-green-500 bg-green-500/10 shadow-[0_0_20px_rgba(34,197,94,0.2)]";
                  icon = <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />;
                } else if (isSelected) {
                  btnClass = "border-destructive bg-destructive/10";
                  icon = <XCircle className="w-5 h-5 text-destructive shrink-0" />;
                } else {
                  btnClass = "opacity-40 border-border";
                }
              }

              return (
                <motion.button
                  key={String(option.id)}
                  initial={{ opacity: 0, y: 16 }}
                  animate={
                    isAnswered && isCorrect
                      ? { opacity: 1, y: 0, scale: [1, 1.04, 0.98, 1] }
                      : isAnswered && isSelected
                      ? { opacity: 1, y: 0, x: [0, -7, 7, -5, 5, -3, 3, 0] }
                      : { opacity: 1, y: 0 }
                  }
                  transition={
                    isAnswered && (isCorrect || isSelected)
                      ? { duration: 0.45, ease: "easeOut" }
                      : { duration: 0.25, delay: idx * 0.06 }
                  }
                  onClick={() => handleOptionSelect(option.id)}
                  disabled={isAnswered}
                  className={`p-4 text-left rounded-xl border-2 transition-all duration-300 flex items-center justify-between gap-3 group ${btnClass}`}
                >
                  <div className="flex-1 min-w-0">
                    <span className={`block font-semibold leading-snug ${mode === "continue" ? "font-arabic text-2xl text-right leading-loose" : "text-base"}`}>
                      {option.label}
                    </span>
                    {option.arabicLabel && mode !== "continue" && (
                      <span className="block font-arabic text-xl mt-1 opacity-70 leading-relaxed">
                        {option.arabicLabel}
                      </span>
                    )}
                  </div>
                  {icon}
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Next Button + Answer Reveal */}
      <AnimatePresence>
        {isAnswered && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 flex flex-col items-center gap-3 w-full"
          >
            {currentQuestion && selectedOption !== currentQuestion.correctOptionId && (
              <p className="text-sm text-muted-foreground text-center">
                Correct:{" "}
                <span className="font-semibold text-green-600 dark:text-green-400">
                  {currentQuestion.options.find(o => o.id === currentQuestion.correctOptionId)?.label}
                </span>
              </p>
            )}
            {currentQuestion && mode !== "continue" && (
              <p className="text-xs text-muted-foreground/70 text-center">
                {currentQuestion.surahName} ({currentQuestion.surahArabicName}) · Juz {currentQuestion.juzNumber} · {currentQuestion.revelationType === "Meccan" ? "Makki" : "Madani"} · {currentQuestion.reciterName}
              </p>
            )}

            {/* Confusion-twin insight */}
            {confusionInsight && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="w-full bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-3"
              >
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-0.5">Watch Out</p>
                <p className="text-sm text-amber-800 dark:text-amber-300">{confusionInsight}</p>
              </motion.div>
            )}

            {/* Miss-endings coaching tip (Continue mode wrong answer) */}
            {mode === "continue" && selectedOption !== currentQuestion?.correctOptionId && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="w-full bg-blue-500/10 border border-blue-500/25 rounded-xl px-4 py-3"
              >
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-0.5">💡 Tip — Ayah Endings</p>
                <p className="text-sm text-blue-800 dark:text-blue-300">
                  The last word(s) of an ayah connect directly to what follows. Try reciting the full ayah out loud — the ending will guide you to the next one.
                </p>
              </motion.div>
            )}

            {/* Ayah translation reveal */}
            {mode !== "continue" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 }}
                className="w-full bg-muted/40 border border-border/50 rounded-xl px-4 py-3 text-center space-y-1.5"
              >
                {translationLoading ? (
                  <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Loading translation…
                  </div>
                ) : ayahTranslation ? (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Sahih International
                    </p>
                    <p className="text-sm text-foreground/90 leading-relaxed italic">
                      "{ayahTranslation}"
                    </p>
                  </>
                ) : null}
              </motion.div>
            )}

            {/* Next verse / continue listening */}
            {mode !== "continue" && currentQuestion && (() => {
              const surah = surahsRef.current.find(s => s.number === currentQuestion.surahNumber);
              const currentInSurah = currentQuestion.ayah.numberInSurah || currentQuestion.ayah.number;
              const latestVerseNum = postAnswerVerseNum ?? (nextAyahNum ?? currentInSurah);
              const hasMoreVerses = surah && latestVerseNum < surah.numberOfAyahs;
              return hasMoreVerses ? (
                <button
                  onClick={() => void playNextVerse()}
                  disabled={postAnswerLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/5 hover:bg-primary/10 text-sm font-medium text-primary transition-all disabled:opacity-50"
                >
                  {postAnswerLoading
                    ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading verse…</>
                    : <><Volume2 className="w-3.5 h-3.5" /> Next Verse</>}
                </button>
              ) : null;
            })()}

            <Button
              size="lg"
              onClick={handleNext}
              className="gap-2 px-8 py-6 text-lg rounded-full shadow-xl"
            >
              {questionNumber + 1 < TOTAL_QUESTIONS ? "Next Question" : "Finish Game"}
              <SkipForward className="w-5 h-5" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Dialog */}
      <Dialog open={isGameOver} onOpenChange={(open) => { if (!open) setLocation("/"); }}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto flex flex-col gap-3 p-5">
          <DialogHeader className="pb-0">
            <DialogTitle className="text-xl text-center">Round Complete!</DialogTitle>
            <DialogDescription className="text-center pt-1">
              You scored <span className="font-bold text-primary text-lg">{score}</span> points
              {" "}({correctCount}/{TOTAL_QUESTIONS} correct)
            </DialogDescription>
          </DialogHeader>

          {/* Challenger comparison banner */}
          {challengerScore > 0 && (
            <div className={`rounded-xl p-3 text-center border ${score > challengerScore ? "bg-emerald-500/10 border-emerald-500/30" : score === challengerScore ? "bg-yellow-500/10 border-yellow-500/30" : "bg-red-500/10 border-red-500/30"}`}>
              <p className="text-sm font-bold">
                {score > challengerScore ? "🏆 You beat the challenge!" : score === challengerScore ? "🤝 It's a tie!" : "😤 The challenger wins this round!"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Your score: <span className="font-bold text-foreground">{score}</span>
                {" "} · Challenger: <span className="font-bold text-foreground">{challengerScore}</span>
              </p>
            </div>
          )}

          {/* Beautiful shareable card */}
          <div className="flex flex-col items-center gap-2">
            <div className="flex justify-center">
              <ShareCard
                ref={shareCardRef}
                score={score}
                correctCount={correctCount}
                totalQuestions={TOTAL_QUESTIONS}
                questionResults={questionResults}
                mode={mode}
                difficulty={difficulty}
                challengeUrl={challengeUrl}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadCard}
              disabled={cardDownloading}
              className="w-full gap-2 text-xs"
            >
              {cardDownloading ? <Loader2 className="w-3 h-3 animate-spin" /> : "⬇️"}
              {cardDownloading ? "Generating…" : "Download Card (PNG)"}
            </Button>
          </div>

          {/* XP gain */}
          {xpGain > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-3 py-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                  <span className="text-sm font-semibold text-yellow-600 dark:text-yellow-400">
                    +{xpGain} XP earned
                  </span>
                  {leveledUp && (
                    <span className="text-xs bg-yellow-500 text-white rounded-full px-2 py-0.5 font-bold">
                      Level Up! → Lv.{newLevel}
                    </span>
                  )}
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">Lv.{level} {levelName}</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress.percent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-yellow-500 to-primary rounded-full"
                />
              </div>
            </motion.div>
          )}

          {/* Newly unlocked achievements */}
          {newAchievements.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-primary/5 border border-primary/20 rounded-xl p-3 space-y-1.5"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-primary text-center">Achievement Unlocked!</p>
              <div className="flex flex-wrap justify-center gap-2">
                {newAchievements.map(id => {
                  const a = ACHIEVEMENTS.find(x => x.id === id);
                  return a ? (
                    <div key={id} className="flex items-center gap-1.5 bg-background/60 border border-primary/20 rounded-lg px-2.5 py-1">
                      <span className="text-lg">{a.emoji}</span>
                      <span className="text-xs font-semibold">{a.title}</span>
                    </div>
                  ) : null;
                })}
              </div>
            </motion.div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="player-name" className="text-sm">Enter your name to save score</Label>
            <Input
              id="player-name"
              placeholder="Your Name"
              value={playerName}
              onChange={e => setPlayerName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") submitScore(); }}
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Button onClick={submitScore} disabled={!playerName.trim() || createScore.isPending} className="w-full">
              {createScore.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Save Score to Leaderboard
            </Button>
            <Button variant="outline" onClick={handleChallengeShare} className="w-full gap-2">
              <Share2 className="w-4 h-4" />
              {challengeCopied ? "Challenge link copied!" : "⚔️ Challenge a Friend"}
            </Button>
            <Button variant="ghost" onClick={() => setLocation("/")} className="w-full">
              Back to Home
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
