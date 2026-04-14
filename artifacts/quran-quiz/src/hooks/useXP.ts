import { useState, useCallback } from "react";

const STORAGE_KEY = "quranquiz_xp";

export const LEVEL_THRESHOLDS = [0, 150, 350, 650, 1050, 1550, 2150, 2850, 3650, 4550];
export const LEVEL_NAMES = [
  "Newcomer", "Seeker", "Student", "Scholar",
  "Memorizer", "Hafiz", "Sheikh", "Mufassir", "Imam", "Grand Scholar",
];

export function getLevel(xp: number): number {
  let level = 1;
  for (let i = 1; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return Math.min(level, LEVEL_NAMES.length);
}

export function getLevelName(xp: number): string {
  return LEVEL_NAMES[getLevel(xp) - 1];
}

export function getXPProgress(xp: number): { current: number; needed: number; percent: number } {
  const level = getLevel(xp);
  const currentThreshold = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextThreshold = LEVEL_THRESHOLDS[level] ?? currentThreshold + 1000;
  const current = xp - currentThreshold;
  const needed = nextThreshold - currentThreshold;
  const percent = Math.min(100, Math.round((current / needed) * 100));
  return { current, needed, percent };
}

export function useXP() {
  const [xp, setXP] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(STORAGE_KEY) ?? "0", 10) || 0;
    } catch {
      return 0;
    }
  });

  const addXP = useCallback((amount: number): { newXP: number; leveledUp: boolean; newLevel: number } => {
    setXP(prev => {
      const oldLevel = getLevel(prev);
      const newXP = prev + amount;
      const newLevel = getLevel(newXP);
      try { localStorage.setItem(STORAGE_KEY, String(newXP)); } catch {}
      return newXP;
    });
    const oldLevel = getLevel(xp);
    const newXP = xp + amount;
    const newLevel = getLevel(newXP);
    return { newXP, leveledUp: newLevel > oldLevel, newLevel };
  }, [xp]);

  return {
    xp,
    addXP,
    level: getLevel(xp),
    levelName: getLevelName(xp),
    progress: getXPProgress(xp),
  };
}
