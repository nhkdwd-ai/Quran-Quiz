/**
 * Voice recognition helpers (Web Speech API).
 *
 * Wraps the browser SpeechRecognition API and provides surah-name matching
 * tolerant of common pronunciations ("al-fatiha", "fatihah", "fatiha",
 * "the opening", etc.).
 */

// Minimal types for SpeechRecognition since TS lib.dom doesn't ship them in all targets.
interface SRResultAlternative { transcript: string; confidence: number }
interface SRResult { 0: SRResultAlternative; isFinal: boolean; length: number }
interface SRResultList { length: number; [index: number]: SRResult }
interface SREvent extends Event { results: SRResultList; resultIndex: number }
interface SRErrorEvent extends Event { error: string }

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SRConstructor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SRConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SRConstructor;
    webkitSpeechRecognition?: SRConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isVoiceSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export interface VoiceSession {
  stop: () => void;
}

export interface StartVoiceOptions {
  lang?: string;
  onPartial?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}

export function startVoice(opts: StartVoiceOptions): VoiceSession | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    opts.onError?.("unsupported");
    return null;
  }
  const rec = new Ctor();
  rec.lang = opts.lang ?? "en-US";
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 3;

  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r) continue;
      const text = r[0]?.transcript ?? "";
      if (r.isFinal) {
        opts.onFinal(text.trim());
      } else {
        interim += text;
      }
    }
    if (interim) opts.onPartial?.(interim.trim());
  };
  rec.onerror = (e) => opts.onError?.(e.error);
  rec.onend = () => opts.onEnd?.();

  try { rec.start(); } catch (err) {
    opts.onError?.(String(err));
    return null;
  }
  return { stop: () => { try { rec.stop(); } catch { /* ignore */ } } };
}

// ── Surah-name fuzzy matching ────────────────────────────────────────────────

/** Normalize a string for surah-name matching. */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .replace(/['’`ʿʾ-]/g, "")
    .replace(/\b(al|an|ar|as|at|az|ad|ash|adh|the)\b/g, "") // strip articles
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array(b.length + 1).fill(0);
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]!;
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      dp[j] = Math.min(
        dp[j]! + 1,
        dp[j - 1]! + 1,
        prev + cost,
      );
      prev = tmp;
    }
  }
  return dp[b.length]!;
}

export interface SurahCandidate {
  /** A key returned to the caller for the matched choice (e.g. englishName) */
  key: string;
  /** All possible spoken forms of this surah (English transliterations + Arabic) */
  aliases: string[];
}

/**
 * Match a spoken transcript against a list of surah candidates.
 * Returns the best match if confident enough, else null.
 */
export function matchSurah(transcript: string, candidates: SurahCandidate[]): string | null {
  const t = normalize(transcript);
  if (!t) return null;

  let best: { key: string; score: number } | null = null;
  for (const c of candidates) {
    for (const alias of c.aliases) {
      const n = normalize(alias);
      if (!n) continue;
      let score: number;
      if (t === n) score = 0;
      else if (t.includes(n) || n.includes(t)) score = 1;
      else score = levenshtein(t, n);
      // Tolerate distance up to ~30% of the alias length.
      const tol = Math.max(2, Math.floor(n.length * 0.3));
      if (score > tol) continue;
      if (!best || score < best.score) best = { key: c.key, score };
    }
  }
  return best?.key ?? null;
}
