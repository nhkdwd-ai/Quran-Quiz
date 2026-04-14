import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Medal, Crown } from "lucide-react";
import { useGetLeaderboard, getGetLeaderboardQueryKey } from "@workspace/api-client-react";
import { GetLeaderboardGameMode } from "@workspace/api-client-react/src/generated/api.schemas";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const rowVariants = {
  hidden: { opacity: 0, x: -20 },
  show: { opacity: 1, x: 0 },
};

type DifficultyFilter = "all" | "easy" | "normal" | "hard";

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "Easy",
  normal: "Normal",
  hard: "Hafiz",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  normal: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  hard: "bg-purple-500/15 text-purple-400 border-purple-500/30",
};

const MODE_TABS: { value: GetLeaderboardGameMode; label: string }[] = [
  { value: "surah", label: "Guess Surah" },
  { value: "reciter", label: "Guess Reciter" },
  { value: "both", label: "Guess Both" },
  { value: "continue", label: "Continue Ayah" },
];

export default function Leaderboard() {
  const [activeTab, setActiveTab] = useState<GetLeaderboardGameMode>("surah");
  const [diffFilter, setDiffFilter] = useState<DifficultyFilter>("all");

  const params = {
    gameMode: activeTab,
    difficulty: diffFilter === "all" ? undefined : diffFilter as "easy" | "normal" | "hard",
    limit: 50,
  };

  const { data: leaderboard, isLoading } = useGetLeaderboard(params, {
    query: {
      queryKey: getGetLeaderboardQueryKey(params),
    },
  });

  return (
    <div className="flex-1 container mx-auto max-w-4xl px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-10"
      >
        <div className="inline-flex items-center justify-center p-3 bg-secondary/10 rounded-2xl mb-4">
          <Trophy className="w-8 h-8 text-secondary" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight mb-4">Leaderboard</h1>
        <p className="text-muted-foreground">Top players across all game modes and difficulties</p>
      </motion.div>

      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as GetLeaderboardGameMode)} className="w-full">
        <TabsList className="grid w-full grid-cols-4 max-w-xl mx-auto mb-4">
          {MODE_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs sm:text-sm">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Difficulty filter */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {(["all", "easy", "normal", "hard"] as DifficultyFilter[]).map((d) => (
          <button
            key={d}
            onClick={() => setDiffFilter(d)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
              diffFilter === d
                ? d === "all"
                  ? "bg-primary text-primary-foreground border-primary"
                  : DIFFICULTY_COLORS[d]
                : "bg-transparent text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            {d === "all" ? "All Difficulties" : DIFFICULTY_LABELS[d]}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeTab}-${diffFilter}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          <Card className="border-none shadow-xl bg-card/60 backdrop-blur overflow-hidden">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-12 text-center text-muted-foreground animate-pulse">
                  Loading scores...
                </div>
              ) : !leaderboard?.entries?.length ? (
                <div className="p-12 text-center text-muted-foreground">
                  No scores yet for this category. Be the first to play!
                </div>
              ) : (
                <motion.div
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  className="divide-y divide-border/50"
                >
                  <div className="grid grid-cols-12 gap-4 p-4 text-sm font-medium text-muted-foreground bg-muted/30">
                    <div className="col-span-2 md:col-span-1 text-center">Rank</div>
                    <div className="col-span-5 md:col-span-4">Player</div>
                    <div className="col-span-3 md:col-span-2 text-right md:text-left">Score</div>
                    <div className="hidden md:block col-span-2">Difficulty</div>
                    <div className="hidden md:block col-span-1">Accuracy</div>
                    <div className="hidden md:block col-span-2 text-right">Date</div>
                  </div>
                  {leaderboard.entries.map((entry, idx) => {
                    const accuracy = Math.round((entry.correctAnswers / entry.totalQuestions) * 100);

                    let RankIcon = null;
                    if (entry.rank === 1) RankIcon = <Crown className="w-5 h-5 text-yellow-500" />;
                    else if (entry.rank === 2) RankIcon = <Medal className="w-5 h-5 text-gray-400" />;
                    else if (entry.rank === 3) RankIcon = <Medal className="w-5 h-5 text-amber-700" />;

                    return (
                      <motion.div
                        key={`${entry.rank}-${entry.playerName}-${idx}`}
                        variants={rowVariants}
                        className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-muted/30 transition-colors"
                      >
                        <div className="col-span-2 md:col-span-1 flex justify-center font-bold text-lg">
                          {RankIcon || <span className="text-muted-foreground">{entry.rank}</span>}
                        </div>
                        <div className="col-span-5 md:col-span-4 font-semibold truncate">
                          {entry.playerName}
                        </div>
                        <div className="col-span-3 md:col-span-2 text-right md:text-left font-bold text-primary">
                          {entry.score}
                        </div>
                        <div className="hidden md:block col-span-2">
                          {entry.difficulty ? (
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium border ${DIFFICULTY_COLORS[entry.difficulty]}`}>
                              {DIFFICULTY_LABELS[entry.difficulty]}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </div>
                        <div className="hidden md:block col-span-1 text-muted-foreground">
                          {accuracy}%
                        </div>
                        <div className="hidden md:block col-span-2 text-right text-sm text-muted-foreground truncate">
                          {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
