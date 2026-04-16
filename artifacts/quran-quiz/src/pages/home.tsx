import { useLocation } from "wouter";
import { motion } from "framer-motion";

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md text-center"
      >
        {/* Arabic mark */}
        <div
          className="text-5xl sm:text-6xl text-primary mb-6 font-arabic leading-none"
          dir="rtl"
          aria-hidden
        >
          ﷽
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-4">
          Quran<span className="text-primary">Quiz</span>
        </h1>

        <p className="text-base sm:text-lg text-muted-foreground leading-relaxed mb-10">
          Test your knowledge of the Quran.{" "}
          <br className="hidden sm:inline" />
          Read an ayah, pick the correct surah.
        </p>

        <button
          onClick={() => setLocation("/play")}
          className="w-full sm:w-auto inline-flex items-center justify-center px-10 py-4 rounded-full bg-primary text-primary-foreground font-semibold text-lg shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-[0.98] transition-all"
        >
          Start Quiz
        </button>

        <p className="text-xs text-muted-foreground mt-6">10 questions · 1 minute</p>
      </motion.div>
    </div>
  );
}
