export interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

/**
 * Arabic names for all 114 surahs, keyed by surah number.
 * Used to render choice buttons in Arabic / Urdu so non-English speakers
 * can play the quiz natively. (Urdu speakers read Arabic script.)
 */
export const SURAH_NAMES_AR: Record<number, string> = {
  1: "الفاتحة", 2: "البقرة", 3: "آل عمران", 4: "النساء", 5: "المائدة",
  6: "الأنعام", 7: "الأعراف", 8: "الأنفال", 9: "التوبة", 10: "يونس",
  11: "هود", 12: "يوسف", 13: "الرعد", 14: "إبراهيم", 15: "الحجر",
  16: "النحل", 17: "الإسراء", 18: "الكهف", 19: "مريم", 20: "طه",
  21: "الأنبياء", 22: "الحج", 23: "المؤمنون", 24: "النور", 25: "الفرقان",
  26: "الشعراء", 27: "النمل", 28: "القصص", 29: "العنكبوت", 30: "الروم",
  31: "لقمان", 32: "السجدة", 33: "الأحزاب", 34: "سبأ", 35: "فاطر",
  36: "يس", 37: "الصافات", 38: "ص", 39: "الزمر", 40: "غافر",
  41: "فصلت", 42: "الشورى", 43: "الزخرف", 44: "الدخان", 45: "الجاثية",
  46: "الأحقاف", 47: "محمد", 48: "الفتح", 49: "الحجرات", 50: "ق",
  51: "الذاريات", 52: "الطور", 53: "النجم", 54: "القمر", 55: "الرحمن",
  56: "الواقعة", 57: "الحديد", 58: "المجادلة", 59: "الحشر", 60: "الممتحنة",
  61: "الصف", 62: "الجمعة", 63: "المنافقون", 64: "التغابن", 65: "الطلاق",
  66: "التحريم", 67: "الملك", 68: "القلم", 69: "الحاقة", 70: "المعارج",
  71: "نوح", 72: "الجن", 73: "المزمل", 74: "المدثر", 75: "القيامة",
  76: "الإنسان", 77: "المرسلات", 78: "النبأ", 79: "النازعات", 80: "عبس",
  81: "التكوير", 82: "الانفطار", 83: "المطففين", 84: "الانشقاق", 85: "البروج",
  86: "الطارق", 87: "الأعلى", 88: "الغاشية", 89: "الفجر", 90: "البلد",
  91: "الشمس", 92: "الليل", 93: "الضحى", 94: "الشرح", 95: "التين",
  96: "العلق", 97: "القدر", 98: "البينة", 99: "الزلزلة", 100: "العاديات",
  101: "القارعة", 102: "التكاثر", 103: "العصر", 104: "الهمزة", 105: "الفيل",
  106: "قريش", 107: "الماعون", 108: "الكوثر", 109: "الكافرون", 110: "النصر",
  111: "المسد", 112: "الإخلاص", 113: "الفلق", 114: "الناس",
};

/**
 * Returns the surah display name in the user's language.
 * - Arabic / Urdu: native Arabic script (Urdu readers can read Arabic)
 * - English: transliterated name
 */
export function getSurahDisplayName(
  surahNumber: number,
  englishName: string,
  lang: "en" | "ur" | "ar",
): string {
  if (lang === "ar" || lang === "ur") {
    return SURAH_NAMES_AR[surahNumber] ?? englishName;
  }
  return englishName;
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

// Expanded list of reciters — verified IDs from alquran.cloud ayah-level audio API
export const RECITERS = [
  { id: "ar.alafasy",            name: "Mishary Rashid Alafasy" },
  { id: "ar.abdurrahmaansudais", name: "Abdur-Rahman as-Sudais" },
  { id: "ar.husary",             name: "Mahmoud Khalil Al-Husary" },
  { id: "ar.husarymujawwad",     name: "Al-Husary (Mujawwad)" },
  { id: "ar.minshawi",           name: "Mohamed Siddiq al-Minshawi" },
  { id: "ar.mahermuaiqly",       name: "Maher Al Mueaqly" },
  { id: "ar.hanirifai",          name: "Hani Ar-Rifai" },
  { id: "ar.abdulbasitmurattal", name: "Abdul Basit Abdul Samad" },
  { id: "ar.abdulsamad",         name: "Abdul Samad" },
  { id: "ar.saoodshuraym",       name: "Saud Al-Shuraim" },
  { id: "ar.muhammadayyoub",     name: "Muhammad Ayyoub" },
  { id: "ar.hudhaify",           name: "Ali Al-Hudhaifi" },
  { id: "ar.muhammadjibreel",    name: "Muhammad Jibreel" },
  { id: "ar.shaatree",           name: "Abu Bakr Ash-Shaatree" },
  { id: "ar.abdullahbasfar",     name: "Abdullah Basfar" },
  { id: "ar.ahmedajamy",         name: "Ahmed ibn Ali al-Ajamy" },
  { id: "ar.ibrahimakhbar",      name: "Ibrahim Al-Akhdar" },
  { id: "ar.aymanswoaid",        name: "Ayman Sowaid" },
];

// Groups of reciters that sound similar — used for harder "both" mode options
export const SIMILAR_RECITER_GROUPS = [
  ["ar.alafasy", "ar.mahermuaiqly", "ar.abdullahbasfar"],
  ["ar.abdurrahmaansudais", "ar.saoodshuraym", "ar.hudhaify"],
  ["ar.husary", "ar.husarymujawwad", "ar.minshawi", "ar.abdulbasitmurattal", "ar.abdulsamad"],
  ["ar.muhammadayyoub", "ar.muhammadjibreel", "ar.shaatree"],
  ["ar.ahmedajamy", "ar.ibrahimakhbar", "ar.aymanswoaid"],
  ["ar.hanirifai"],
];

/** Pick a random reciter from the full list. */
export function pickRandomReciter(): { id: string; name: string } {
  return RECITERS[Math.floor(Math.random() * RECITERS.length)];
}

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

export type Difficulty = "easy" | "normal" | "hard";

// How many seconds to play before auto-pausing (hard/hafiz mode). 0 = no limit.
export const CLIP_SECONDS: Record<Difficulty, number> = {
  easy: 0,
  normal: 0,
  hard: 12,
};

let surahsCache: Surah[] | null = null;

export async function getSurahs(): Promise<Surah[]> {
  if (surahsCache) return surahsCache;
  const res = await fetch(proxiedAlquranUrl("/v1/surah"));
  if (!res.ok) throw new Error(`Failed to fetch surahs: ${res.status}`);
  const data = await res.json();
  surahsCache = data.data;
  return surahsCache!;
}

/**
 * alquran.cloud doesn't send CORS headers, so all browser calls to it must
 * go through our same-origin /api/audio/proxy (which already whitelists
 * api.alquran.cloud and streams the response body unchanged).
 */
// Per-load cache-buster: ensures clients that previously cached a broken
// proxy response (pre-fix) re-fetch on first navigation, and that all
// proxied JSON metadata is bypass-cached normally afterward.
const PROXY_CACHE_BUSTER = Date.now().toString(36);
function proxiedAlquranUrl(path: string): string {
  return `/api/audio/proxy?url=${encodeURIComponent(`https://api.alquran.cloud${path}`)}&_=${PROXY_CACHE_BUSTER}`;
}

/** alquran.cloud occasionally returns 502 under load. Retry transient
 *  failures once or twice with a short backoff so a single hiccup doesn't
 *  poison the whole quiz generation. */
async function fetchProxiedWithRetry(path: string, attempts = 3): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(proxiedAlquranUrl(path));
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    if (i < attempts - 1) await new Promise(r => setTimeout(r, 200 * (i + 1)));
  }
  throw lastErr instanceof Error ? lastErr : new Error("Fetch failed");
}

export async function getRandomAyahAudio(
  surahNumber: number,
  ayahNumber: number,
  edition: string
): Promise<AyahResponse> {
  const res = await fetchProxiedWithRetry(`/v1/ayah/${surahNumber}:${ayahNumber}/${edition}`);
  const data = await res.json();
  if (data.code !== 200 || !data.data?.audio) {
    throw new Error("No audio in response");
  }
  return data.data;
}

export async function getAyahText(surahNumber: number, ayahNumber: number): Promise<AyahResponse> {
  const res = await fetchProxiedWithRetry(`/v1/ayah/${surahNumber}:${ayahNumber}/quran-uthmani`);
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

// ─── Seeded RNG (mulberry32) ──────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let s = seed;
  return () => {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str: string): number {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = (((h << 5) + h) + str.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

export function createSeededRandom(seed: string): () => number {
  return mulberry32(hashStr(seed));
}

export function generateChallengeSeed(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function seededInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function seededItems<T>(arr: T[], count: number, rng: () => number): T[] {
  const s = [...arr].sort(() => rng() - 0.5);
  return s.slice(0, Math.min(count, s.length));
}

export function seededSurahWeighted(surahs: Surah[], rng: () => number): Surah {
  const byJuz: Record<number, Surah[]> = {};
  for (const s of surahs) {
    const j = SURAH_TO_JUZ[s.number] ?? 1;
    (byJuz[j] ??= []).push(s);
  }
  const keys = Object.keys(byJuz);
  const juz = keys[Math.floor(rng() * keys.length)];
  const pool = byJuz[Number(juz)];
  return pool[Math.floor(rng() * pool.length)];
}

// ─── Daily Ayah ───────────────────────────────────────────────────────────────

const FEATURED_AYAHS = [
  { surah: 1,   ayah: 1,   theme: "The Opening — Al-Fatiha" },
  { surah: 2,   ayah: 255, theme: "Ayat al-Kursi — The Throne Verse" },
  { surah: 2,   ayah: 286, theme: "No burden greater than one can bear" },
  { surah: 112, ayah: 1,   theme: "Al-Ikhlas — Pure Monotheism" },
  { surah: 55,  ayah: 13,  theme: "Which of the favors of your Lord will you deny?" },
  { surah: 94,  ayah: 5,   theme: "With every hardship comes ease" },
  { surah: 3,   ayah: 173, theme: "Allah is sufficient for us" },
  { surah: 65,  ayah: 3,   theme: "Whoever relies on Allah — He will suffice him" },
  { surah: 39,  ayah: 53,  theme: "Do not despair of Allah's mercy" },
  { surah: 13,  ayah: 28,  theme: "Hearts find rest in the remembrance of Allah" },
  { surah: 24,  ayah: 35,  theme: "Ayat an-Nur — Light upon Light" },
  { surah: 2,   ayah: 152, theme: "Remember Me and I will remember you" },
  { surah: 103, ayah: 2,   theme: "Al-Asr — By Time, mankind is in loss" },
  { surah: 40,  ayah: 60,  theme: "Call upon Me and I will respond" },
  { surah: 2,   ayah: 216, theme: "Perhaps you dislike a thing that is good for you" },
  { surah: 20,  ayah: 114, theme: "My Lord, increase me in knowledge" },
  { surah: 89,  ayah: 27,  theme: "O tranquil soul, return to your Lord" },
  { surah: 93,  ayah: 11,  theme: "And of the favor of your Lord, speak" },
  { surah: 29,  ayah: 45,  theme: "Prayer prevents immorality and wrongdoing" },
  { surah: 33,  ayah: 56,  theme: "Allah and His angels bless the Prophet ﷺ" },
  { surah: 57,  ayah: 3,   theme: "He is the First, the Last, the Manifest, the Hidden" },
  { surah: 18,  ayah: 10,  theme: "The people of the cave — grant us mercy" },
  { surah: 3,   ayah: 185, theme: "Every soul shall taste death" },
  { surah: 36,  ayah: 82,  theme: "His command is: Be! And it is" },
  { surah: 67,  ayah: 1,   theme: "Blessed is He in whose hand is all dominion" },
  { surah: 56,  ayah: 77,  theme: "Indeed it is a noble Quran" },
  { surah: 17,  ayah: 44,  theme: "Everything glorifies His praise" },
  { surah: 21,  ayah: 87,  theme: "The prayer of Prophet Yunus" },
  { surah: 9,   ayah: 128, theme: "A Messenger from among yourselves" },
  { surah: 49,  ayah: 13,  theme: "We created you from a male and female" },
];

export interface DailyAyahInfo { surah: number; ayah: number; theme: string }

export function getDailyAyahInfo(): DailyAyahInfo {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return FEATURED_AYAHS[dayOfYear % FEATURED_AYAHS.length];
}

export interface AyahDetails {
  arabicText: string;
  translation: string;
  surahName: string;
  surahEnglishName: string;
  audioUrl: string;
}

export async function getAyahDetails(surahNum: number, ayahNum: number): Promise<AyahDetails | null> {
  try {
    const [aRes, tRes] = await Promise.all([
      fetch(proxiedAlquranUrl(`/v1/ayah/${surahNum}:${ayahNum}/quran-uthmani`)),
      fetch(proxiedAlquranUrl(`/v1/ayah/${surahNum}:${ayahNum}/en.sahih`)),
    ]);
    const [aData, tData] = await Promise.all([aRes.json(), tRes.json()]);
    if (aData.code !== 200 || tData.code !== 200) return null;
    const globalNum: number = aData.data.number;
    return {
      arabicText: aData.data.text as string,
      translation: tData.data.text as string,
      surahName: aData.data.surah.name as string,
      surahEnglishName: aData.data.surah.englishName as string,
      audioUrl: proxiedAudioUrl(`https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNum}.mp3`),
    };
  } catch { return null; }
}

/** Return reciters from the same "similar sound" group as the given reciter */
export function getSimilarReciters(reciterId: string) {
  const group = SIMILAR_RECITER_GROUPS.find(g => g.includes(reciterId)) ?? [];
  return RECITERS.filter(r => group.includes(r.id) && r.id !== reciterId);
}

/** Fetch the Sahih International English translation for a specific ayah */
export async function getAyahTranslation(surahNumber: number, ayahInSurah: number): Promise<string | null> {
  try {
    const res = await fetch(proxiedAlquranUrl(`/v1/ayah/${surahNumber}:${ayahInSurah}/en.sahih`));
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
  { id: "trainer",      emoji: "🧠", title: "Dedicated Trainer", description: "Complete a Personal Training session" },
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

/**
 * Returns a pool of surahs weighted by mistake count.
 * A surah with 3 mistakes appears 3× more often than one with 1 mistake.
 * Also includes neighboring surahs (±2) at 1× weight so players encounter
 * "similar" context and not just the exact verses they failed on.
 */
export function getMistakeWeightedPool(surahs: Surah[]): Surah[] {
  const m = getMistakes();
  const pool: Surah[] = [];
  const addedNeighbors = new Set<number>();

  for (const [numStr, count] of Object.entries(m)) {
    if (count <= 0) continue;
    const surah = surahs.find(s => s.number === Number(numStr));
    if (!surah) continue;

    // Add the mistake surah weighted by count (capped at 5× to avoid monopoly)
    for (let i = 0; i < Math.min(count, 5); i++) pool.push(surah);

    // Add neighboring surahs once each for contextual exposure
    for (const delta of [-2, -1, 1, 2]) {
      const neighborNum = surah.number + delta;
      if (neighborNum < 1 || neighborNum > 114) continue;
      if (addedNeighbors.has(neighborNum)) continue;
      const neighbor = surahs.find(s => s.number === neighborNum);
      if (neighbor) { pool.push(neighbor); addedNeighbors.add(neighborNum); }
    }
  }

  return pool;
}

/** Total mistake count across all surahs */
export function getTotalMistakeCount(): number {
  const m = getMistakes();
  return Object.values(m).reduce((a, b) => a + b, 0);
}

// ─── Confusion-twin pairs ─────────────────────────────────────────────────────
// Surahs that share identical or near-identical ayah text / recitation patterns
// and are therefore commonly mixed up by players.
export const CONFUSION_PAIRS: Record<number, number[]> = {
  // Al-Mu'awwidhatain — both open with "قُلْ أَعُوذُ بِرَبِّ"
  113: [114], 114: [113],
  // Ad-Duha / Al-Inshirah — revealed as a pair, same comforting tone
  93: [94],  94: [93],
  // Al-Fil / Quraysh — thematically one message, often recited together
  105: [106], 106: [105],
  // Al-Muzzammil / Al-Muddaththir — same revelation period, same prophetic call
  73: [74],  74: [73],
  // Al-Ikhlas / Al-Kafirun — both are declarations of tawhid / rejection
  112: [109], 109: [112],
  // Ar-Rahman / Al-Waqi'a — both have repeated structural refrains
  55: [56],  56: [55],
  // Al-Qamar / Adh-Dhariyat / Al-Haaqqa — share "فَكَيْفَ كَانَ عَذَابِي وَنُذُرِ"
  54: [51, 69], 51: [54], 69: [54],
  // Al-Mursalat / Al-Mutaffifin — share "وَيْلٌ يَوْمَئِذٍ لِّلْمُكَذِّبِينَ" / "وَيْلٌ لِّلْمُطَفِّفِينَ"
  77: [83],  83: [77],
  // Al-Baqara / Al-Imran — extensive shared phrases and themes
  2: [3],    3: [2],
  // An-Nisa / Al-Ma'ida — consecutive legislative surahs, many overlapping rulings
  4: [5],    5: [4],
  // Al-Isra / Al-Kahf — thematically paired, similar narrative voices
  17: [18],  18: [17],
  // Maryam / Ta-Ha — consecutive Meccan surahs with Prophet stories
  19: [20],  20: [19],
  // Ya-Sin / As-Saffat — similar opening oaths and themes
  36: [37],  37: [36],
  // Al-Anbiya / Al-Mu'minun — extensive Prophet narratives, shared phrases
  21: [23],  23: [21],
  // As-Sajdah / Al-Insan — paired in Fajr sunnah, similar themes of creation/reward
  32: [76],  76: [32],
};

/** Returns surah numbers that are commonly confused with the given surah */
export function getConfusionTwins(surahNum: number): number[] {
  return CONFUSION_PAIRS[surahNum] ?? [];
}
