import { Sparkles } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useXP, LEVEL_NAMES, LEVEL_THRESHOLDS } from "@/hooks/useXP";

export default function XPBadge() {
  const { xp, level, levelName, progress } = useXP();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-muted/60 transition-colors text-xs font-semibold text-primary/80 hover:text-primary">
          <Sparkles className="h-3.5 w-3.5 text-yellow-500" />
          <span>Lv.{level}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold text-sm">Level {level}</p>
              <p className="text-xs text-muted-foreground">{levelName}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-primary text-sm">{xp.toLocaleString()} XP</p>
            </div>
          </div>

          {/* XP Progress bar */}
          <div className="space-y-1">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-yellow-500 to-primary rounded-full transition-all duration-500"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            {level < LEVEL_NAMES.length ? (
              <p className="text-xs text-muted-foreground text-right">
                {progress.current} / {progress.needed} XP to next level
              </p>
            ) : (
              <p className="text-xs text-muted-foreground text-right">Max level reached!</p>
            )}
          </div>

          {/* Level ladder */}
          <div className="border-t pt-3 space-y-1">
            {LEVEL_NAMES.map((name, i) => {
              const lvl = i + 1;
              const isCurrentLevel = lvl === level;
              const isUnlocked = lvl <= level;
              return (
                <div
                  key={name}
                  className={`flex items-center justify-between text-xs py-0.5 ${
                    isCurrentLevel ? "text-primary font-semibold" : isUnlocked ? "text-foreground/70" : "text-muted-foreground/40"
                  }`}
                >
                  <span>{isCurrentLevel ? "► " : ""}{name}</span>
                  <span>{LEVEL_THRESHOLDS[i].toLocaleString()} XP</span>
                </div>
              );
            })}
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
