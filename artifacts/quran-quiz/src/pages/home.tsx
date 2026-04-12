import { motion } from "framer-motion";
import { Link } from "wouter";
import { BookOpen, Mic2, Layers } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const modes = [
  {
    id: "surah",
    title: "Guess the Surah",
    description: "Listen to a recitation and identify which Surah it belongs to.",
    icon: BookOpen,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  {
    id: "reciter",
    title: "Guess the Reciter",
    description: "Listen to a famous reciter and identify who is reciting.",
    icon: Mic2,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  {
    id: "both",
    title: "Guess Both",
    description: "The ultimate challenge. Identify both the Surah and the reciter.",
    icon: Layers,
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
  },
];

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

export default function Home() {
  return (
    <div className="flex-1 container mx-auto max-w-5xl px-4 py-12 md:py-24 flex flex-col items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center max-w-2xl mx-auto mb-16"
      >
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-2xl mb-6">
          <BookOpen className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
          Test Your <span className="text-primary">Quranic</span> Knowledge
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground leading-relaxed">
          A spiritually enriching, playful knowledge game. Listen to short audio clips of Quranic recitations and try to identify the Surah, the reciter, or both.
        </p>
      </motion.div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl"
      >
        {modes.map((mode) => (
          <motion.div key={mode.id} variants={itemVariants}>
            <Link href={`/play?mode=${mode.id}`}>
              <Card className="h-full cursor-pointer hover:border-primary/50 transition-all duration-300 hover:shadow-lg group border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${mode.bg} group-hover:scale-110 transition-transform duration-300`}>
                    <mode.icon className={`w-6 h-6 ${mode.color}`} />
                  </div>
                  <CardTitle className="text-xl">{mode.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm text-muted-foreground">
                    {mode.description}
                  </CardDescription>
                  <div className="mt-6">
                    <Button variant="secondary" className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      Play Now
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}