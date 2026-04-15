import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Moon, Sun, BookOpen, Trophy, BarChart2, GraduationCap, Brain } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import UserBadge from "@/components/UserBadge";
import XPBadge from "@/components/XPBadge";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans">
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto max-w-5xl flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="bg-primary/10 p-2 rounded-xl group-hover:bg-primary/20 transition-colors">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <span className="font-bold text-xl tracking-tight hidden sm:inline-block">QuranQuiz</span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-4">
            <Link href="/learn">
              <Button variant={location === "/learn" ? "secondary" : "ghost"} size="sm" className="gap-2">
                <GraduationCap className="h-4 w-4" />
                <span className="hidden sm:inline-block">Learn</span>
              </Button>
            </Link>
            <Link href="/trivia">
              <Button variant={location === "/trivia" ? "secondary" : "ghost"} size="sm" className="gap-2">
                <Brain className="h-4 w-4" />
                <span className="hidden sm:inline-block">Trivia</span>
              </Button>
            </Link>
            <Link href="/leaderboard">
              <Button variant={location === "/leaderboard" ? "secondary" : "ghost"} size="sm" className="gap-2">
                <Trophy className="h-4 w-4" />
                <span className="hidden sm:inline-block">Leaderboard</span>
              </Button>
            </Link>
            <Link href="/stats">
              <Button variant={location === "/stats" ? "secondary" : "ghost"} size="sm" className="gap-2">
                <BarChart2 className="h-4 w-4" />
                <span className="hidden sm:inline-block">Stats</span>
              </Button>
            </Link>

            <div className="w-px h-6 bg-border mx-1 sm:mx-2"></div>
            <XPBadge />
            <UserBadge />

            {mounted && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                aria-label="Toggle theme"
              >
                {theme === "dark" ? (
                  <Sun className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" />
                ) : (
                  <Moon className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" />
                )}
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {children}
      </main>

      <footer className="border-t py-6 md:py-0">
        <div className="container mx-auto max-w-5xl flex flex-col items-center justify-center gap-2 md:h-16 md:flex-row md:justify-between px-4">
          <p className="text-sm leading-loose text-muted-foreground text-center md:text-left">
            Built for Quran students and enthusiasts.
          </p>
          <p className="text-xs text-muted-foreground/70 text-center">
            Powered by{" "}
            <a
              href="https://quran.foundation"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-muted-foreground transition-colors"
            >
              Quran Foundation API
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}