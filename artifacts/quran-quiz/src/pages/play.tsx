import { useEffect, useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, SkipForward, Loader2, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { getSurahs, getRandomAyahAudio, proxiedAudioUrl, RECITERS, getRandomInt, getRandomItems, type Surah, type AyahResponse } from "@/lib/quran-api";
import { recordReadingSession, recordActivityDay } from "@/hooks/useQFUser";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useCreateScore } from "@workspace/api-client-react";
import { type CreateScoreBodyGameMode } from "@workspace/api-client-react/src/generated/api.schemas";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GameMode = "surah" | "reciter" | "both";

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
}

const TOTAL_QUESTIONS = 10;

export default function PlayGame() {
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const mode = (searchParams.get("mode") || "surah") as GameMode;

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [surahsLoaded, setSurahsLoaded] = useState(false);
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

  const createScore = useCreateScore();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const surahsRef = useRef<Surah[]>([]);
  const gameStartTimeRef = useRef<number>(Date.now());
  const playedVersesRef = useRef<Array<{ surah: number; ayah: number }>>([]);

  // Keep surahsRef in sync
  useEffect(() => {
    surahsRef.current = surahs;
  }, [surahs]);

  // Whenever currentQuestion changes, set audio src and attempt autoplay.
  // This runs AFTER React has rendered the <audio> element, so audioRef is always valid.
  useEffect(() => {
    if (!currentQuestion || !audioRef.current) return;
    const audio = audioRef.current;
    audio.src = proxiedAudioUrl(currentQuestion.ayah.audio);
    audio.load();
    audio.play().catch(() => {
      // Autoplay blocked by browser — user can click the play button
    });
  }, [currentQuestion]);

  const generateQuestion = useCallback(async (surahsList: Surah[]) => {
    setLoading(true);
    setSelectedOption(null);
    setIsAnswered(false);
    setAudioProgress(0);
    setLoadError(false);

    // Stop current audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }

    let attempts = 0;
    while (attempts < 3) {
      try {
        const targetSurah = surahsList[getRandomInt(0, surahsList.length - 1)];
        const targetAyahNum = getRandomInt(1, Math.min(targetSurah.numberOfAyahs, 20));
        const targetReciter = RECITERS[getRandomInt(0, RECITERS.length - 1)];

        const ayahData = await getRandomAyahAudio(targetSurah.number, targetAyahNum, targetReciter.id);

        if (!ayahData || !ayahData.audio) {
          attempts++;
          continue;
        }

        let options: Option[] = [];
        let correctOptionId: string | number = "";

        if (mode === "surah") {
          correctOptionId = targetSurah.number;
          const otherSurahs = getRandomItems(surahsList.filter(s => s.number !== targetSurah.number), 3);
          options = getRandomItems([targetSurah, ...otherSurahs].map(s => ({
            id: s.number,
            label: s.englishName,
            arabicLabel: s.name,
          })), 4);
        } else if (mode === "reciter") {
          correctOptionId = targetReciter.id;
          const otherReciters = getRandomItems(RECITERS.filter(r => r.id !== targetReciter.id), 3);
          options = getRandomItems([targetReciter, ...otherReciters].map(r => ({
            id: r.id,
            label: r.name,
          })), 4);
        } else {
          // Both mode: guess surah AND reciter together
          correctOptionId = `${targetSurah.number}__${targetReciter.id}`;
          const wrongOptions: Option[] = [];
          const usedIds = new Set([correctOptionId]);
          let tries = 0;
          while (wrongOptions.length < 3 && tries < 20) {
            tries++;
            const wS = surahsList[getRandomInt(0, surahsList.length - 1)];
            const wR = RECITERS[getRandomInt(0, RECITERS.length - 1)];
            const wId = `${wS.number}__${wR.id}`;
            if (!usedIds.has(wId)) {
              usedIds.add(wId);
              wrongOptions.push({
                id: wId,
                label: `${wS.englishName} — ${wR.name}`,
                arabicLabel: wS.name,
              });
            }
          }
          options = getRandomItems([{
            id: correctOptionId,
            label: `${targetSurah.englishName} — ${targetReciter.name}`,
            arabicLabel: targetSurah.name,
          }, ...wrongOptions], 4);
        }

        setCurrentQuestion({
          ayah: ayahData,
          options,
          correctOptionId,
          surahName: targetSurah.englishName,
          surahArabicName: targetSurah.name,
          reciterName: targetReciter.name,
        });
        setLoading(false);
        // Audio setup is handled by the useEffect watching currentQuestion
        return;
      } catch {
        attempts++;
      }
    }

    // All attempts failed
    setLoadError(true);
    setLoading(false);
  }, [mode]);

  // Initial load: fetch surahs then generate first question
  useEffect(() => {
    const init = async () => {
      try {
        const surahsData = await getSurahs();
        setSurahs(surahsData);
        surahsRef.current = surahsData;
        setSurahsLoaded(true);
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

    if (optionId === currentQuestion.correctOptionId) {
      setScore(prev => prev + (mode === "both" ? 20 : 10));
      setCorrectCount(prev => prev + 1);
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }

    // Record this verse as a reading session (fire-and-forget)
    const ayahNum = currentQuestion.ayah.number;
    const surahNum = currentQuestion.ayah.surah.number;
    playedVersesRef.current.push({ surah: surahNum, ayah: ayahNum });
    recordReadingSession(surahNum, ayahNum);
  };

  const handleNext = async () => {
    const nextNum = questionNumber + 1;
    if (nextNum < TOTAL_QUESTIONS) {
      setQuestionNumber(nextNum);
      await generateQuestion(surahsRef.current);
    } else {
      // Game over — record activity day with total seconds played
      const seconds = Math.round((Date.now() - gameStartTimeRef.current) / 1000);
      const verses = playedVersesRef.current;
      if (verses.length > 0) {
        const ranges = verses
          .map(v => `${v.surah}:${v.ayah}-${v.surah}:${v.ayah}`)
          .join(",");
        recordActivityDay(Math.max(seconds, 60), ranges);
      }
      setIsGameOver(true);
    }
  };

  const toggleAudio = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(() => {});
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current && audioRef.current.duration) {
      const progress = (audioRef.current.currentTime / audioRef.current.duration) * 100;
      setAudioProgress(isNaN(progress) ? 0 : progress);
    }
  };

  const submitScore = () => {
    if (!playerName.trim()) return;
    createScore.mutate(
      {
        data: {
          playerName: playerName.trim(),
          score,
          totalQuestions: TOTAL_QUESTIONS,
          correctAnswers: correctCount,
          gameMode: mode as CreateScoreBodyGameMode,
        },
      },
      {
        onSuccess: () => setLocation("/leaderboard"),
      }
    );
  };

  const retryQuestion = () => {
    generateQuestion(surahsRef.current);
  };

  const questionLabel =
    mode === "surah" ? "Guess the Surah" :
    mode === "reciter" ? "Guess the Reciter" :
    "Guess Both";

  if (loading && !currentQuestion) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-muted-foreground animate-pulse">Loading recitation...</p>
      </div>
    );
  }

  if (loadError && !currentQuestion) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4 text-center">
        <AlertCircle className="w-12 h-12 text-destructive" />
        <p className="text-lg font-semibold">Failed to load audio</p>
        <p className="text-muted-foreground max-w-sm">Could not fetch recitation audio. Please check your connection and try again.</p>
        <Button onClick={retryQuestion}>Try Again</Button>
      </div>
    );
  }

  return (
    <div className="flex-1 container mx-auto max-w-3xl px-4 py-8 md:py-12 flex flex-col">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider mb-1">
            {questionLabel}
          </p>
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
      <Card className="border-none shadow-xl bg-card/60 backdrop-blur mb-8 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
        <CardContent className="p-8 md:p-12 flex flex-col items-center relative z-10">
          <div
            className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-8 relative group cursor-pointer"
            onClick={toggleAudio}
            data-testid="button-play-pause"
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
            <div
              className="h-full bg-primary transition-all duration-100 ease-linear"
              style={{ width: `${audioProgress}%` }}
            />
          </div>

          <p className="text-xs text-muted-foreground mt-2">
            {isPlaying ? "Playing..." : "Click to play"}
          </p>

          <audio
            ref={audioRef}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={handleAudioTimeUpdate}
          />
        </CardContent>
      </Card>

      {/* Answer Options */}
      <AnimatePresence mode="wait">
        {currentQuestion && !loading && (
          <motion.div
            key={questionNumber}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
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
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.08 }}
                  onClick={() => handleOptionSelect(option.id)}
                  disabled={isAnswered}
                  data-testid={`option-${idx}`}
                  className={`p-5 text-left rounded-xl border-2 transition-all duration-300 flex items-center justify-between gap-3 group ${btnClass}`}
                >
                  <div className="flex-1 min-w-0">
                    <span className="block font-semibold text-base leading-snug">
                      {option.label}
                    </span>
                    {option.arabicLabel && (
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

      {/* Next Button */}
      <AnimatePresence>
        {isAnswered && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 flex flex-col items-center gap-3"
          >
            {currentQuestion && selectedOption !== currentQuestion.correctOptionId && (
              <p className="text-sm text-muted-foreground">
                Correct answer:{" "}
                <span className="font-semibold text-green-600 dark:text-green-400">
                  {currentQuestion.options.find(o => o.id === currentQuestion.correctOptionId)?.label}
                </span>
              </p>
            )}
            <Button
              size="lg"
              onClick={handleNext}
              className="gap-2 px-8 py-6 text-lg rounded-full shadow-xl"
              data-testid="button-next"
            >
              {questionNumber + 1 < TOTAL_QUESTIONS ? "Next Question" : "Finish Game"}
              <SkipForward className="w-5 h-5" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Dialog */}
      <Dialog open={isGameOver} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl text-center">Round Complete!</DialogTitle>
            <DialogDescription className="text-center pt-2">
              You scored{" "}
              <span className="font-bold text-primary text-xl">{score}</span> points
              <br />
              ({correctCount} out of {TOTAL_QUESTIONS} correct)
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-2">
              <Label htmlFor="player-name">Enter your name to save score</Label>
              <Input
                id="player-name"
                data-testid="input-player-name"
                placeholder="Your Name"
                value={playerName}
                onChange={e => setPlayerName(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") submitScore(); }}
                className="text-lg"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter className="flex-col gap-2">
            <Button
              onClick={submitScore}
              disabled={!playerName.trim() || createScore.isPending}
              className="w-full"
              data-testid="button-save-score"
            >
              {createScore.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Save Score to Leaderboard
            </Button>
            <Button variant="ghost" onClick={() => setLocation("/")} className="w-full">
              Back to Home
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
