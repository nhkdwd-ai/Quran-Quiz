import { motion } from "framer-motion";
import { BarChart2, Users, Trophy, Target, PlayCircle } from "lucide-react";
import { useGetStats, getGetStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

export default function Stats() {
  const { data: stats, isLoading } = useGetStats({
    query: {
      queryKey: getGetStatsQueryKey(),
    }
  });

  return (
    <div className="flex-1 container mx-auto max-w-5xl px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-12"
      >
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-2xl mb-4">
          <BarChart2 className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight mb-4">Global Statistics</h1>
        <p className="text-muted-foreground">Insights from all QuranQuiz players</p>
      </motion.div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="animate-pulse bg-muted/50 border-none shadow-sm">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <div className="w-24 h-5 bg-muted rounded"></div>
                <div className="w-8 h-8 bg-muted rounded-full"></div>
              </CardHeader>
              <CardContent>
                <div className="w-16 h-8 bg-muted rounded mb-2"></div>
                <div className="w-32 h-4 bg-muted rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          <motion.div variants={itemVariants}>
            <Card className="border-none shadow-lg bg-card/60 backdrop-blur h-full">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Games Played</CardTitle>
                <PlayCircle className="w-5 h-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.totalGamesPlayed?.toLocaleString() || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Across all modes</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="border-none shadow-lg bg-card/60 backdrop-blur h-full">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">Players Today</CardTitle>
                <Users className="w-5 h-5 text-secondary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.totalPlayersToday?.toLocaleString() || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Active users in last 24h</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="border-none shadow-lg bg-card/60 backdrop-blur h-full">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">Top Score</CardTitle>
                <Trophy className="w-5 h-5 text-yellow-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.topScore?.toLocaleString() || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Highest recorded score</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="border-none shadow-lg bg-card/60 backdrop-blur h-full">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">Average Score</CardTitle>
                <Target className="w-5 h-5 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{Math.round(stats?.averageScore || 0).toLocaleString()}</div>
                <p className="text-xs text-muted-foreground mt-1">Global average per game</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="border-none shadow-lg bg-card/60 backdrop-blur h-full">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">Most Played Mode</CardTitle>
                <BarChart2 className="w-5 h-5 text-indigo-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold capitalize">{stats?.mostPlayedMode || "N/A"}</div>
                <p className="text-xs text-muted-foreground mt-1">Community favorite</p>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}