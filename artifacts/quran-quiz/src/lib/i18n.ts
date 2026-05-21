import { useSyncExternalStore } from "react";

export type Lang = "en" | "ur" | "ar";

const STORAGE_KEY = "quranquiz:lang";
const EVENT = "quranquiz:lang-change";

export const LANGUAGES: { id: Lang; label: string; nativeLabel: string }[] = [
  { id: "en", label: "English", nativeLabel: "English" },
  { id: "ur", label: "Urdu", nativeLabel: "اردو" },
  { id: "ar", label: "Arabic", nativeLabel: "العربية" },
];

function readLang(): Lang {
  if (typeof window === "undefined") return "en";
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === "ur" || raw === "ar" || raw === "en" ? raw : "en";
}

export function setLang(l: Lang) {
  localStorage.setItem(STORAGE_KEY, l);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, readLang, () => "en");
}

/** True if the current language is right-to-left. */
export function isRtl(l: Lang): boolean {
  return l === "ur" || l === "ar";
}

type Dict = Record<string, string>;

const en: Dict = {
  // Home
  tagline: "Read an ayah, pick the correct surah.",
  chooseDifficulty: "Choose difficulty",
  easyLabel: "Easy",
  easyHint: "Juz 29 & 30 surahs",
  normalLabel: "Normal",
  normalHint: "Common weekly surahs (Yasin, Kahf, Mulk…)",
  hardLabel: "Hafiz Mode",
  hardHint: "Any surah, deep ayahs",
  modeSurah: "Guess Surah",
  modeNext: "Next Ayah",
  modeMix: "Mix",
  viewLeaderboard: "View Leaderboard",
  quizInfo: "10 questions · about a minute",

  // Play
  loadingQuiz: "Loading quiz…",
  questionLabel: "Question",
  of: "of",
  score: "Score",
  whichSurah: "Which surah is this ayah from?",
  loadingAyah: "Loading ayah…",
  recitedBy: "Recited by",
  nextQuestion: "Next Question",
  seeResults: "See Results",
  offlineMode: "Offline mode — using sample questions",
  listeningToFullAyah: "Listening to full Ayah…",
  showHint: "Show Hint",
  translationTitle: "Translation",
  loadingTranslation: "Loading translation…",
  translationError: "Couldn't load translation.",
  surahLabel: "Surah",
  verseLabel: "Verse",
  revealedMeccan: "Revealed in Mecca",
  revealedMedinan: "Revealed in Medina",
  exitQuiz: "Exit",
  exitConfirm: "Exit the quiz? Your progress will be lost.",
  hintCost: "(−½ pt)",
  continuePrompt: "Which ayah comes next?",
  continueListenHint: "Listen carefully — then pick the ayah that comes next.",

  // End screen
  newHighScore: "🎉 New High Score!",
  challengeFriend: "Challenge a Friend",
  linkCopied: "Copied — paste it anywhere!",
  perfectMsg: "Perfect! MashAllah!",
  greatMsg: "Great job!",
  keepMsg: "Keep practicing!",
  dontGiveUp: "Don't give up!",
  youScored: "You scored",
  difficulty: "Difficulty",
  yourName: "Your name",
  saveToLeaderboard: "Save to Leaderboard",
  saving: "Saving…",
  savedToLeaderboard: "✓ Saved to leaderboard",
  saveError: "Couldn't save — try again.",
  playAgain: "Play Again",
  home: "Home",

  // Leaderboard
  leaderboardTitle: "Leaderboard",
  leaderboardSubtitle: "Top scores across all players",
  filterAll: "All",
  filterEasy: "Easy",
  filterNormal: "Normal",
  filterHard: "Hafiz",
  loadingScores: "Loading scores…",
  loadError: "Couldn't load the leaderboard.",
  tryAgain: "Try again",
  noScoresYet: "No scores yet — be the first to play!",
  startQuiz: "Start a Quiz",
  correctLabel: "correct",
  ptsLabel: "pts",
  poweredBy: "Powered by",
};

const ur: Dict = {
  tagline: "آیت پڑھیں، درست سورت منتخب کریں۔",
  chooseDifficulty: "مشکل کی سطح منتخب کریں",
  easyLabel: "آسان",
  easyHint: "پارہ ۲۹ اور ۳۰ کی سورتیں",
  normalLabel: "درمیانی",
  normalHint: "روزمرہ کی مشہور سورتیں (یسٰین، کہف، ملک)",
  hardLabel: "حافظ موڈ",
  hardHint: "کوئی بھی سورت، گہری آیات",
  modeSurah: "سورت پہچانیں",
  modeNext: "اگلی آیت",
  modeMix: "مکس",
  viewLeaderboard: "لیڈر بورڈ دیکھیں",
  quizInfo: "۱۰ سوالات · تقریباً ایک منٹ",

  loadingQuiz: "کوئز لوڈ ہو رہا ہے…",
  questionLabel: "سوال",
  of: "از",
  score: "اسکور",
  whichSurah: "یہ آیت کس سورت سے ہے؟",
  loadingAyah: "آیت لوڈ ہو رہی ہے…",
  recitedBy: "قاری",
  nextQuestion: "اگلا سوال",
  seeResults: "نتیجہ دیکھیں",
  offlineMode: "آف لائن موڈ — نمونہ سوالات",
  listeningToFullAyah: "پوری آیت سنی جا رہی ہے…",
  showHint: "اشارہ دکھائیں",
  translationTitle: "ترجمہ",
  loadingTranslation: "ترجمہ لوڈ ہو رہا ہے…",
  translationError: "ترجمہ لوڈ نہیں ہو سکا۔",
  surahLabel: "سورہ",
  verseLabel: "آیت",
  revealedMeccan: "مکی",
  revealedMedinan: "مدنی",
  exitQuiz: "باہر نکلیں",
  exitConfirm: "کوئز سے باہر نکلیں؟ آپ کی پیشرفت ضائع ہو جائے گی۔",
  hintCost: "(−½ پوائنٹ)",
  continuePrompt: "اگلی آیت کون سی ہے؟",
  continueListenHint: "غور سے سنیں — پھر اگلی آیت کا انتخاب کریں۔",

  newHighScore: "🎉 نیا بہترین اسکور!",
  challengeFriend: "دوست کو چیلنج کریں",
  linkCopied: "کاپی ہو گیا — کہیں بھی پیسٹ کریں!",
  perfectMsg: "شاندار! ماشاءاللہ",
  greatMsg: "بہت خوب!",
  keepMsg: "مشق جاری رکھیں!",
  dontGiveUp: "ہمت نہ ہاریں!",
  youScored: "آپ کا اسکور",
  difficulty: "سطح",
  yourName: "آپ کا نام",
  saveToLeaderboard: "لیڈر بورڈ میں محفوظ کریں",
  saving: "محفوظ ہو رہا ہے…",
  savedToLeaderboard: "✓ محفوظ ہو گیا",
  saveError: "محفوظ نہیں ہوا — دوبارہ کوشش کریں۔",
  playAgain: "دوبارہ کھیلیں",
  home: "ہوم",

  leaderboardTitle: "لیڈر بورڈ",
  leaderboardSubtitle: "سب سے زیادہ اسکور",
  filterAll: "سب",
  filterEasy: "آسان",
  filterNormal: "درمیانی",
  filterHard: "حافظ",
  loadingScores: "اسکور لوڈ ہو رہے ہیں…",
  loadError: "لیڈر بورڈ لوڈ نہیں ہو سکا۔",
  tryAgain: "دوبارہ کوشش کریں",
  noScoresYet: "ابھی کوئی اسکور نہیں — پہلے آپ کھیلیں!",
  startQuiz: "کوئز شروع کریں",
  correctLabel: "درست",
  ptsLabel: "پوائنٹس",
  poweredBy: "بذریعہ",
};

const ar: Dict = {
  tagline: "اقرأ الآية واختر السورة الصحيحة.",
  chooseDifficulty: "اختر مستوى الصعوبة",
  easyLabel: "سهل",
  easyHint: "سور الجزء ٢٩ و ٣٠",
  normalLabel: "متوسط",
  normalHint: "سور يومية مشهورة (يس، الكهف، الملك)",
  hardLabel: "وضع الحافظ",
  hardHint: "أي سورة، آيات عميقة",
  modeSurah: "خمّن السورة",
  modeNext: "الآية التالية",
  modeMix: "مزيج",
  viewLeaderboard: "عرض المتصدرين",
  quizInfo: "١٠ أسئلة · دقيقة تقريباً",

  loadingQuiz: "جارٍ تحميل الاختبار…",
  questionLabel: "السؤال",
  of: "من",
  score: "النقاط",
  whichSurah: "من أي سورة هذه الآية؟",
  loadingAyah: "جارٍ تحميل الآية…",
  recitedBy: "بصوت",
  nextQuestion: "السؤال التالي",
  seeResults: "عرض النتائج",
  offlineMode: "وضع عدم الاتصال — أسئلة تجريبية",
  listeningToFullAyah: "الاستماع إلى الآية كاملة…",
  showHint: "أظهر التلميح",
  translationTitle: "الترجمة",
  loadingTranslation: "جارٍ تحميل الترجمة…",
  translationError: "تعذّر تحميل الترجمة.",
  surahLabel: "سورة",
  verseLabel: "آية",
  revealedMeccan: "مكية",
  revealedMedinan: "مدنية",
  exitQuiz: "خروج",
  exitConfirm: "هل تريد الخروج من الاختبار؟ سيتم فقدان تقدمك.",
  hintCost: "(−½ نقطة)",
  continuePrompt: "ما هي الآية التالية؟",
  continueListenHint: "استمع جيدًا — ثم اختر الآية التي تأتي بعدها.",

  newHighScore: "🎉 رقم قياسي جديد!",
  challengeFriend: "تحدَّ صديقاً",
  linkCopied: "تم النسخ — الصقه في أي مكان!",
  perfectMsg: "ممتاز! ما شاء الله",
  greatMsg: "أحسنت!",
  keepMsg: "استمر بالممارسة!",
  dontGiveUp: "لا تستسلم!",
  youScored: "حصلت على",
  difficulty: "المستوى",
  yourName: "اسمك",
  saveToLeaderboard: "احفظ في المتصدرين",
  saving: "جارٍ الحفظ…",
  savedToLeaderboard: "✓ تم الحفظ",
  saveError: "تعذّر الحفظ — حاول مجدداً.",
  playAgain: "العب مجدداً",
  home: "الرئيسية",

  leaderboardTitle: "المتصدرون",
  leaderboardSubtitle: "أعلى النقاط بين اللاعبين",
  filterAll: "الكل",
  filterEasy: "سهل",
  filterNormal: "متوسط",
  filterHard: "حافظ",
  loadingScores: "جارٍ تحميل النقاط…",
  loadError: "تعذّر تحميل المتصدرين.",
  tryAgain: "حاول مجدداً",
  noScoresYet: "لا توجد نتائج بعد — كن أول اللاعبين!",
  startQuiz: "ابدأ الاختبار",
  correctLabel: "صحيحة",
  ptsLabel: "نقطة",
  poweredBy: "مدعوم من",
};

const DICTS: Record<Lang, Dict> = { en, ur, ar };

export function useT(): (key: keyof typeof en) => string {
  const lang = useLang();
  const dict = DICTS[lang] ?? en;
  return (key) => dict[key] ?? en[key] ?? String(key);
}
