export interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Edition {
  identifier: string;
  language: string;
  name: string;
  englishName: string;
  format: string;
  type: string;
}

export interface AyahResponse {
  number: number;
  numberInSurah: number;
  audio: string;
  audioSecondary: string[];
  text: string;
  surah: Surah;
  edition: Edition;
}

// Expanded list of reciters — verified IDs from alquran.cloud API
export const RECITERS = [
  { id: "ar.alafasy",            name: "Mishary Rashid Alafasy" },
  { id: "ar.abdurrahmaansudais", name: "Abdur-Rahman as-Sudais" },
  { id: "ar.husary",             name: "Mahmoud Khalil Al-Husary" },
  { id: "ar.minshawi",           name: "Mohamed Siddiq al-Minshawi" },
  { id: "ar.mahermuaiqly",       name: "Maher Al Mueaqly" },
  { id: "ar.hanirifai",          name: "Hani Ar-Rifai" },
  { id: "ar.abdulbasitmurattal", name: "Abdul Basit Abdul Samad" },
  { id: "ar.saoodshuraym",       name: "Saud Al-Shuraim" },
  { id: "ar.muhammadayyoub",     name: "Muhammad Ayyoub" },
  { id: "ar.hudhaify",           name: "Ali Al-Hudhaifi" },
  { id: "ar.muhammadjibreel",    name: "Muhammad Jibreel" },
  { id: "ar.shaatree",           name: "Abu Bakr Ash-Shaatree" },
  { id: "ar.abdullahbasfar",     name: "Abdullah Basfar" },
];

// Groups of reciters that sound similar — used for harder "both" mode options
export const SIMILAR_RECITER_GROUPS = [
  ["ar.alafasy", "ar.mahermuaiqly", "ar.abdullahbasfar"],
  ["ar.abdurrahmaansudais", "ar.saoodshuraym", "ar.hudhaify"],
  ["ar.husary", "ar.minshawi", "ar.abdulbasitmurattal"],
  ["ar.muhammadayyoub", "ar.muhammadjibreel", "ar.shaatree"],
  ["ar.hanirifai"],
];

// Maps each surah number (1-114) to its primary Juz
export const SURAH_TO_JUZ: Record<number, number> = {
  1:1,2:1,3:3,4:4,5:6,6:7,7:8,8:9,9:10,10:11,
  11:11,12:12,13:13,14:13,15:14,16:14,17:15,18:15,19:16,20:16,
  21:17,22:17,23:18,24:18,25:18,26:19,27:19,28:20,29:20,30:21,
  31:21,32:21,33:21,34:22,35:22,36:22,37:23,38:23,39:23,40:24,
  41:24,42:25,43:25,44:25,45:25,46:26,47:26,48:26,49:26,50:26,
  51:26,52:27,53:27,54:27,55:27,56:27,57:27,58:28,59:28,60:28,
  61:28,62:28,63:28,64:28,65:28,66:28,67:29,68:29,69:29,70:29,
  71:29,72:29,73:29,74:29,75:29,76:29,77:29,78:30,79:30,80:30,
  81:30,82:30,83:30,84:30,85:30,86:30,87:30,88:30,89:30,90:30,
  91:30,92:30,93:30,94:30,95:30,96:30,97:30,98:30,99:30,100:30,
  101:30,102:30,103:30,104:30,105:30,106:30,107:30,108:30,109:30,
  110:30,111:30,112:30,113:30,114:30,
};

export type JuzFilter = "all" | "last5" | "last10" | "last15" | "juz30";

export function filterSurahsByJuz(surahs: Surah[], filter: JuzFilter): Surah[] {
  if (filter === "all") return surahs;
  const minJuz = filter === "juz30" ? 30 : filter === "last5" ? 26 : filter === "last10" ? 21 : 16;
  return surahs.filter(s => (SURAH_TO_JUZ[s.number] ?? 1) >= minJuz);
}

export type Difficulty = "easy" | "normal" | "hard" | "heardle";

// How many seconds to play before auto-pausing (hard/hafiz mode). 0 = no limit.
// heardle is handled separately with progressive reveal.
export const CLIP_SECONDS: Record<Difficulty, number> = {
  easy: 0,
  normal: 0,
  hard: 12,
  heardle: 2, // initial clip — extended by "Hear More"
};

let surahsCache: Surah[] | null = null;

export async function getSurahs(): Promise<Surah[]> {
  if (surahsCache) return surahsCache;
  const res = await fetch("https://api.alquran.cloud/v1/surah");
  if (!res.ok) throw new Error(`Failed to fetch surahs: ${res.status}`);
  const data = await res.json();
  surahsCache = data.data;
  return surahsCache!;
}

export async function getRandomAyahAudio(
  surahNumber: number,
  ayahNumber: number,
  edition: string
): Promise<AyahResponse> {
  const url = `https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/${edition}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ayah audio: ${res.status}`);
  const data = await res.json();
  if (data.code !== 200 || !data.data?.audio) {
    throw new Error("No audio in response");
  }
  return data.data;
}

export async function getAyahText(surahNumber: number, ayahNumber: number): Promise<AyahResponse> {
  const url = `https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/quran-uthmani`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ayah text: ${res.status}`);
  const data = await res.json();
  if (data.code !== 200) throw new Error("Bad response from text API");
  return data.data;
}

/**
 * Wraps an external audio URL through our backend proxy so it works
 * on deployed HTTPS sites without CORS / COEP / mixed-content issues.
 */
export function proxiedAudioUrl(externalUrl: string): string {
  return `/api/audio/proxy?url=${encodeURIComponent(externalUrl)}`;
}

export function getRandomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function getRandomItems<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

/**
 * Pick a random surah with equal Juz weighting — picks a random Juz first,
 * then a random surah within it. Prevents Juz 30 (37 surahs) from dominating.
 */
export function getRandomSurahWeighted(surahs: Surah[]): Surah {
  // Group surahs by Juz
  const byJuz: Record<number, Surah[]> = {};
  for (const s of surahs) {
    const juz = SURAH_TO_JUZ[s.number] ?? 1;
    if (!byJuz[juz]) byJuz[juz] = [];
    byJuz[juz].push(s);
  }
  const juzKeys = Object.keys(byJuz);
  const randomJuz = juzKeys[getRandomInt(0, juzKeys.length - 1)];
  const pool = byJuz[Number(randomJuz)];
  return pool[getRandomInt(0, pool.length - 1)];
}

/** Return reciters from the same "similar sound" group as the given reciter */
export function getSimilarReciters(reciterId: string) {
  const group = SIMILAR_RECITER_GROUPS.find(g => g.includes(reciterId)) ?? [];
  return RECITERS.filter(r => group.includes(r.id) && r.id !== reciterId);
}

/** Fetch the Sahih International English translation for a specific ayah */
export async function getAyahTranslation(surahNumber: number, ayahInSurah: number): Promise<string | null> {
  try {
    const url = `https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahInSurah}/en.sahih`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.code !== 200) return null;
    return (data.data?.text as string) ?? null;
  } catch {
    return null;
  }
}

/** Today's date as a numeric seed (YYYYMMDD) */
export function getDailyDateSeed(): number {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

/** Check if today's daily challenge is complete */
export function isDailyChallengeDone(): boolean {
  try {
    return localStorage.getItem(`quranquiz_daily_${getDailyDateSeed()}`) === "done";
  } catch { return false; }
}

/** Mark today's daily challenge as done */
export function markDailyChallengeAsDone(): void {
  try {
    localStorage.setItem(`quranquiz_daily_${getDailyDateSeed()}`, "done");
  } catch {}
}

// ─── Streak tracking ───────────────────────────────────────────────────────

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getStreak(): number {
  try {
    const raw = localStorage.getItem("quranquiz_streak");
    if (!raw) return 0;
    const data = JSON.parse(raw) as { count: number; lastPlayed: string };
    if (data.lastPlayed === todayStr() || data.lastPlayed === yesterdayStr()) return data.count;
    return 0;
  } catch { return 0; }
}

/** Call when a game session completes. Returns the new streak count. */
export function updateStreak(): number {
  try {
    const today = todayStr();
    const raw = localStorage.getItem("quranquiz_streak");
    let count = 1;
    if (raw) {
      const data = JSON.parse(raw) as { count: number; lastPlayed: string };
      if (data.lastPlayed === today) return data.count;
      if (data.lastPlayed === yesterdayStr()) count = data.count + 1;
    }
    localStorage.setItem("quranquiz_streak", JSON.stringify({ count, lastPlayed: today }));
    return count;
  } catch { return 1; }
}

// ─── Mistake / weak-spot tracking ────────────────────────────────────────────

export function getMistakes(): Record<number, number> {
  try {
    const raw = localStorage.getItem("quranquiz_mistakes");
    return raw ? (JSON.parse(raw) as Record<number, number>) : {};
  } catch { return {}; }
}

export function recordMistake(surahNum: number): void {
  try {
    const m = getMistakes();
    m[surahNum] = (m[surahNum] ?? 0) + 1;
    localStorage.setItem("quranquiz_mistakes", JSON.stringify(m));
  } catch {}
}

export function reduceMistake(surahNum: number): void {
  try {
    const m = getMistakes();
    if (!m[surahNum]) return;
    m[surahNum]--;
    if (m[surahNum] <= 0) delete m[surahNum];
    localStorage.setItem("quranquiz_mistakes", JSON.stringify(m));
  } catch {}
}

// ─── Achievements ────────────────────────────────────────────────────────────

export interface Achievement {
  id: string;
  title: string;
  description: string;
  emoji: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_game",   emoji: "🌟", title: "First Step",     description: "Complete your first game" },
  { id: "perfect",      emoji: "💎", title: "Flawless",       description: "Get every question right (10/10)" },
  { id: "streak_3",     emoji: "🔥", title: "On Fire",        description: "Reach a 3-day streak" },
  { id: "streak_7",     emoji: "🕌", title: "Devoted",        description: "Reach a 7-day streak" },
  { id: "hafiz_mode",   emoji: "🎓", title: "Hafiz",          description: "Finish a game in Hafiz Mode" },
  { id: "both_master",  emoji: "🏆", title: "Double Expert",  description: "Score 100+ pts in Guess Both" },
  { id: "weak_spots",   emoji: "🎯", title: "Self-Aware",     description: "Complete a Weak Spots session" },
  { id: "daily_done",   emoji: "📅", title: "Daily Devotee",  description: "Complete a Daily Challenge" },
];

export function getUnlockedAchievements(): Set<string> {
  try {
    const raw = localStorage.getItem("quranquiz_achievements");
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch { return new Set(); }
}

/** Unlock an achievement. Returns true if it was newly unlocked. */
export function unlockAchievement(id: string): boolean {
  try {
    const unlocked = getUnlockedAchievements();
    if (unlocked.has(id)) return false;
    unlocked.add(id);
    localStorage.setItem("quranquiz_achievements", JSON.stringify([...unlocked]));
    return true;
  } catch { return false; }
}

// ─── Personal stats ───────────────────────────────────────────────────────────

export interface PersonalStats {
  gamesPlayed: number;
  bestScore: number;
  totalCorrect: number;
  totalQuestions: number;
}

export function getPersonalStats(): PersonalStats {
  try {
    const raw = localStorage.getItem("quranquiz_stats");
    return raw ? (JSON.parse(raw) as PersonalStats) : { gamesPlayed: 0, bestScore: 0, totalCorrect: 0, totalQuestions: 0 };
  } catch { return { gamesPlayed: 0, bestScore: 0, totalCorrect: 0, totalQuestions: 0 }; }
}

export function recordGameResult(score: number, correct: number, total: number): void {
  try {
    const s = getPersonalStats();
    s.gamesPlayed++;
    s.bestScore = Math.max(s.bestScore, score);
    s.totalCorrect += correct;
    s.totalQuestions += total;
    localStorage.setItem("quranquiz_stats", JSON.stringify(s));
  } catch {}
}

/** Returns top-N surahs by mistake count, enriched with surah metadata */
export function getTopMistakes(
  surahs: Surah[],
  topN = 6,
): Array<{ surah: Surah; times: number }> {
  const m = getMistakes();
  return Object.entries(m)
    .filter(([, c]) => c > 0)
    .sort(([, a], [, b]) => b - a)
    .slice(0, topN)
    .flatMap(([numStr, times]) => {
      const surah = surahs.find(s => s.number === Number(numStr));
      return surah ? [{ surah, times }] : [];
    });
}
