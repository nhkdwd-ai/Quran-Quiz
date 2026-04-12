import { useEffect, useState, useRef } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, SkipForward, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { getSurahs, getRandomAyahAudio, RECITERS, getRandomInt, getRandomItems, Surah, AyahResponse } from "@/lib/quran-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useCreateScore } from "@workspace/api-client-react";
import { CreateScoreBodyGameMode } from "@workspace/api-client-react/src/generated/api.schemas";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GameMode = "surah" | "reciter" | "both";

interface Question {
  ayah: AyahResponse;
  options: { id: string | number; label: string; arabicLabel?: string }[];
  correctOptionId: string | number;
}

const TOTAL_QUESTIONS = 10;

export default function PlayGame() {
  const [location, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const mode = (searchParams.get("mode") || "surah") as GameMode;

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  
  const [isGameOver, setIsGameOver] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const createScore = useCreateScore();

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const initGame = async () => {
      try {
        const surahsData = await getSurahs();
        setSurahs(surahsData);
        await generateQuestion(surahsData);
      } catch (error) {
        console.error("Failed to init game", error);
      }
    };
    initGame();
  }, []);

  const generateQuestion = async (surahsList: Surah[] = surahs) => {
    setLoading(true);
    setSelectedOption(null);
    setIsAnswered(false);
    setAudioProgress(0);

    try {
      // Pick random surah and ayah
      const targetSurah = surahsList[getRandomInt(0, surahsList.length - 1)];
      const targetAyahNum = getRandomInt(1, targetSurah.numberOfAyahs);
      const targetReciter = RECITERS[getRandomInt(0, RECITERS.length - 1)];

      const ayahData = await getRandomAyahAudio(targetSurah.number, targetAyahNum, targetReciter.id);

      let options: Question["options"] = [];
      let correctOptionId: string | number = "";

      if (mode === "surah") {
        correctOptionId = targetSurah.number;
        const otherSurahs = getRandomItems(surahsList.filter(s => s.number !== targetSurah.number), 3);
        options = [targetSurah, ...otherSurahs].map(s => ({
          id: s.number,
          label: s.englishName,
          arabicLabel: s.name
        }));
      } else if (mode === "reciter") {
        correctOptionId = targetReciter.id;
        const otherReciters = getRandomItems(RECITERS.filter(r => r.id !== targetReciter.id), 3);
        options = [targetReciter, ...otherReciters].map(r => ({
          id: r.id,
          label: r.name
        }));
      } else {
        // Both - let's do guess the surah first to keep it simple or combined string
        correctOptionId = `${targetSurah.number}-${targetReciter.id}`;
        
        // Generate 3 wrong combinations
        const wrongCombos = [];
        for (let i=0; i<3; i++) {
          const wS = surahsList[getRandomInt(0, surahsList.length - 1)];
          const wR = RECITERS[getRandomInt(0, RECITERS.length - 1)];
          wrongCombos.push({
            id: `${wS.number}-${wR.id}`,
            label: `${wS.englishName} - ${wR.name}`,
            arabicLabel: wS.name
          });
        }
        options = [{
          id: correctOptionId,
          label: `${targetSurah.englishName} - ${targetReciter.name}`,
          arabicLabel: targetSurah.name
        }, ...wrongCombos];
      }

      // Shuffle options
      options = getRandomItems(options, options.length);

      setQuestions(prev => {
        const newQs = [...prev];
        newQs[currentQuestionIndex] = { ayah: ayahData, options, correctOptionId };
        return newQs;
      });
      setLoading(false);
      
      // Auto play audio
      if (audioRef.current) {
        audioRef.current.load();
        audioRef.current.play().catch(e => console.log("Autoplay prevented", e));
      }
    } catch (error) {
      console.error("Failed to generate question", error);
      setLoading(false);
    }
  };

  const handleOptionSelect = (optionId: string | number) => {
    if (isAnswered) return;
    
    setSelectedOption(optionId);
    setIsAnswered(true);
    
    const currentQ = questions[currentQuestionIndex];
    if (optionId === currentQ.correctOptionId) {
      setScore(prev => prev + (mode === "both" ? 20 : 10));
    }
    
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex + 1 < TOTAL_QUESTIONS) {
      setCurrentQuestionIndex(prev => prev + 1);
      generateQuestion(surahs);
    } else {
      setIsGameOver(true);
    }
  };

  const toggleAudio = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioRef.current) {
      const progress = (audioRef.current.currentTime / audioRef.current.duration) * 100;
      setAudioProgress(isNaN(progress) ? 0 : progress);
    }
  };

  const submitScore = async () => {
    if (!playerName.trim()) return;
    
    const correctAnswers = score / (mode === "both" ? 20 : 10);
    
    createScore.mutate(
      {
        data: {
          playerName,
          score,
          totalQuestions: TOTAL_QUESTIONS,
          correctAnswers,
          gameMode: mode as CreateScoreBodyGameMode,
        }
      },
      {
        onSuccess: () => {
          setLocation("/leaderboard");
        }
      }
    );
  };

  if (loading && !questions[currentQuestionIndex]) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground animate-pulse">Loading recitation...</p>
      </div>
    );
  }

  const currentQ = questions[currentQuestionIndex];

  return (
    <div className="flex-1 container mx-auto max-w-3xl px-4 py-8 md:py-12 flex flex-col">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider mb-1">
            {mode === "surah" ? "Guess the Surah" : mode === "reciter" ? "Guess the Reciter" : "Guess Both"}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-primary">Score: {score}</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-muted-foreground mb-2">
            Question {currentQuestionIndex + 1} / {TOTAL_QUESTIONS}
          </p>
          <div className="w-32 h-2 bg-secondary/20 rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary transition-all duration-500 ease-out" 
              style={{ width: `${((currentQuestionIndex) / TOTAL_QUESTIONS) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <Card className="border-none shadow-xl bg-card/60 backdrop-blur mb-8 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
        <CardContent className="p-8 md:p-12 flex flex-col items-center relative z-10">
          <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-8 relative group cursor-pointer" onClick={toggleAudio}>
            <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-[spin_10s_linear_infinite]" />
            <div className="absolute inset-2 rounded-full border border-primary/40 animate-[spin_15s_linear_infinite_reverse]" />
            {isPlaying ? (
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
          
          <audio 
            ref={audioRef}
            src={currentQ?.ayah.audio}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={handleAudioTimeUpdate}
            className="hidden"
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AnimatePresence mode="popLayout">
          {currentQ?.options.map((option, idx) => {
            const isSelected = selectedOption === option.id;
            const isCorrect = option.id === currentQ.correctOptionId;
            const showStatus = isAnswered;
            
            let btnClass = "border-border hover:border-primary/50 hover:bg-primary/5";
            let icon = null;
            
            if (showStatus) {
              if (isCorrect) {
                btnClass = "border-success bg-success/10 text-success-foreground shadow-[0_0_20px_rgba(0,255,0,0.2)]";
                icon = <CheckCircle2 className="w-5 h-5 text-success" />;
              } else if (isSelected && !isCorrect) {
                btnClass = "border-destructive bg-destructive/10 text-destructive-foreground";
                icon = <XCircle className="w-5 h-5 text-destructive" />;
              } else {
                btnClass = "opacity-50 border-border bg-transparent";
              }
            }

            return (
              <motion.button
                key={option.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.1 }}
                onClick={() => handleOptionSelect(option.id)}
                disabled={isAnswered}
                className={`p-6 text-left rounded-xl border-2 transition-all duration-300 flex items-center justify-between group ${btnClass}`}
              >
                <div>
                  <span className={`block font-semibold text-lg ${showStatus && (isCorrect || isSelected) ? "" : "group-hover:text-primary transition-colors"}`}>
                    {option.label}
                  </span>
                  {option.arabicLabel && (
                    <span className="block font-arabic text-2xl mt-2 opacity-80">
                      {option.arabicLabel}
                    </span>
                  )}
                </div>
                {icon}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {isAnswered && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 flex justify-center"
          >
            <Button size="lg" onClick={handleNext} className="gap-2 px-8 py-6 text-lg rounded-full shadow-xl">
              {currentQuestionIndex + 1 < TOTAL_QUESTIONS ? "Next Question" : "Finish Game"}
              <SkipForward className="w-5 h-5" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={isGameOver} onOpenChange={(open) => { if (!open && isGameOver) setIsGameOver(true); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl text-center">Round Complete!</DialogTitle>
            <DialogDescription className="text-center pt-2">
              You scored <span className="font-bold text-primary text-xl">{score}</span> points
              <br/>
              ({score / (mode === "both" ? 20 : 10)} out of {TOTAL_QUESTIONS} correct)
            </DialogDescription>
          </DialogHeader>
          <div className="py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Enter your name to save score</Label>
                <Input 
                  id="name" 
                  placeholder="Your Name" 
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="text-lg"
                  autoFocus
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button 
              onClick={submitScore} 
              disabled={!playerName.trim() || createScore.isPending}
              className="w-full"
            >
              {createScore.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Save Score to Leaderboard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}