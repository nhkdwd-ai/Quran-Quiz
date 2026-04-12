import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Medal, Crown } from "lucide-react";
import { useGetLeaderboard, getGetLeaderboardQueryKey } from "@workspace/api-client-react";
import { GetLeaderboardGameMode } from "@workspace/api-client-react/src/generated/api.schemas";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { formatDistanceToNow } from "date-fns";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const rowVariants = {
  hidden: { opacity: 0, x: -20 },
  show: { opacity: 1, x: 0 },
};

export default function Leaderboard() {
  const [activeTab, setActiveTab] = useState<GetLeaderboardGameMode>("surah");

  const { data: leaderboard, isLoading } = useGetLeaderboard(
    { gameMode: activeTab, limit: 50 },
    {
      query: {
        queryKey: getGetLeaderboardQueryKey({ gameMode: activeTab, limit: 50 }),
      },
    }
  );

  return (
    <div className="flex-1 container mx-auto max-w-4xl px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-12"
      >
        <div className="inline-flex items-center justify-center p-3 bg-secondary/10 rounded-2xl mb-4">
          <Trophy className="w-8 h-8 text-secondary" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight mb-4">Leaderboard</h1>
        <p className="text-muted-foreground">Top players across all game modes</p>
      </motion.div>

      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as GetLeaderboardGameMode)} className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-md mx-auto mb-8">
          <TabsTrigger value="surah">Surah</TabsTrigger>
          <TabsTrigger value="reciter">Reciter</TabsTrigger>
          <TabsTrigger value="both">Both</TabsTrigger>
        </TabsList>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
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
                    No scores yet. Be the first to play!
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
                      <div className="col-span-6 md:col-span-5">Player</div>
                      <div className="col-span-4 md:col-span-2 text-right md:text-left">Score</div>
                      <div className="hidden md:block col-span-2">Accuracy</div>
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
                          <div className="col-span-6 md:col-span-5 font-semibold truncate">
                            {entry.playerName}
                          </div>
                          <div className="col-span-4 md:col-span-2 text-right md:text-left font-bold text-primary">
                            {entry.score}
                          </div>
                          <div className="hidden md:block col-span-2 text-muted-foreground">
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
      </Tabs>
    </div>
  );
}