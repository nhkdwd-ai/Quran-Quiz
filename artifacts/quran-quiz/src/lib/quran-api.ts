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

export const RECITERS = [
  { id: "ar.alafasy", name: "Mishary Rashid Alafasy" },
  { id: "ar.abdurrahmaansudais", name: "Abdur-Rahman as-Sudais" },
  { id: "ar.husary", name: "Mahmoud Khalil Al-Husary" },
  { id: "ar.minshawi", name: "Mohamed Siddiq al-Minshawi" },
  { id: "ar.muhammadjibreel", name: "Muhammad Jibreel" },
  { id: "ar.shaatree", name: "Abu Bakr al-Shatri" },
];

export async function getSurahs(): Promise<Surah[]> {
  const res = await fetch("https://api.alquran.cloud/v1/surah");
  const data = await res.json();
  return data.data;
}

export async function getRandomAyahAudio(surahNumber: number, ayahNumber: number, edition: string): Promise<AyahResponse> {
  const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/${edition}`);
  const data = await res.json();
  return data.data;
}

export function getRandomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function getRandomItems<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}