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
  audio: string;
  audioSecondary: string[];
  text: string;
  surah: Surah;
  edition: Edition;
}

// Only include verified, working audio editions from Al-Quran Cloud API
export const RECITERS = [
  { id: "ar.alafasy", name: "Mishary Rashid Alafasy" },
  { id: "ar.abdurrahmaansudais", name: "Abdur-Rahman as-Sudais" },
  { id: "ar.husary", name: "Mahmoud Khalil Al-Husary" },
  { id: "ar.minshawi", name: "Mohamed Siddiq al-Minshawi" },
  { id: "ar.mahermuaiqly", name: "Maher Al Mueaqly" },
  { id: "ar.hanirifai", name: "Hani Ar-Rifai" },
];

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
