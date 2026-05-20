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
  easyHint: "Short Juz 30 surahs",
  normalLabel: "Normal",
  normalHint: "Popular well-known surahs",
  hardLabel: "Hafiz Mode",
  hardHint: "Deep ayahs from surahs 1–77",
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

  // Onboarding
  onboardingTitle: "What is your goal with the Quran?",
  onboardingSubtitle: "Pick what matters most to you — we'll remind you on your home screen.",
  onboardingSkip: "Skip for now",
  onboardingContinue: "Continue",
  goalMemorize:    "Memorize",
  goalMemorizeDesc:"Strengthen my hifz and recall",
  goalMemorizeMotive: "Every ayah you recognize gets you closer to hifz.",
  goalTranslation: "Understand translation",
  goalTranslationDesc: "Learn what the verses mean",
  goalTranslationMotive: "Read with meaning — let every word speak to you.",
  goalSpiritual:   "Connect spiritually",
  goalSpiritualDesc: "Build a deeper relationship with the Quran",
  goalSpiritualMotive: "A few moments today brings the Quran closer to your heart.",
  goalRecitation:  "Improve recitation",
  goalRecitationDesc: "Train my ear with the masters",
  goalRecitationMotive: "Listen carefully — the masters are teaching you tajwid.",
  goalDaily:       "Build a daily habit",
  goalDailyDesc:   "Spend time with the Quran every day",
  goalDailyMotive: "Show up today — small daily steps build lifelong love.",
  goalExplore:     "Just exploring",
  goalExploreDesc: "Discover the Quran one ayah at a time",
  goalExploreMotive: "Every quiz uncovers something new — keep exploring.",
  yourGoal: "Your goal",
  changeGoal: "Change",

  // Streak
  streakLabel: "Streak",
  streakMilestone3: "🔥 3 in a row — keep going!",
  streakMilestone5: "🔥🔥 5 in a row — on fire!",
  streakMilestone10: "🔥🔥🔥 10 in a row — unstoppable!",

  // Voice
  voiceMode: "Voice mode",
  voiceListening: "Listening… say the surah name",
  voiceUnsupported: "Voice not supported in this browser",
  voicePermissionError: "Microphone access denied",
  voiceNoMatch: "Didn't catch that — try again",
  voiceTapToSpeak: "Tap mic to answer with your voice",

  // Related ayah
  relatedAyah: "Related ayah",
  playRelated: "Play related verse",
  pauseRelated: "Pause",
  loadingRelated: "Loading…",
  relatedUnavailable: "Audio unavailable right now",
};

const ur: Dict = {
  tagline: "آیت پڑھیں، درست سورت منتخب کریں۔",
  chooseDifficulty: "مشکل کی سطح منتخب کریں",
  easyLabel: "آسان",
  easyHint: "پارہ ۳۰ کی مختصر سورتیں",
  normalLabel: "درمیانی",
  normalHint: "مشہور سورتیں",
  hardLabel: "حافظ موڈ",
  hardHint: "سورہ ۱ تا ۷۷ کی گہری آیات",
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

  onboardingTitle: "قرآن کے ساتھ آپ کا مقصد کیا ہے؟",
  onboardingSubtitle: "جو آپ کے لیے سب سے اہم ہے منتخب کریں — ہم اسے ہوم پر یاد دلائیں گے۔",
  onboardingSkip: "ابھی چھوڑیں",
  onboardingContinue: "جاری رکھیں",
  goalMemorize:    "حفظ",
  goalMemorizeDesc:"اپنا حفظ مضبوط کریں",
  goalMemorizeMotive: "ہر پہچانی ہوئی آیت آپ کو حفظ کے قریب لے جاتی ہے۔",
  goalTranslation: "ترجمہ سمجھنا",
  goalTranslationDesc: "آیات کا مفہوم سیکھیں",
  goalTranslationMotive: "معنی کے ساتھ پڑھیں — ہر لفظ آپ سے بات کرے۔",
  goalSpiritual:   "روحانی تعلق",
  goalSpiritualDesc: "قرآن سے گہرا رشتہ بنائیں",
  goalSpiritualMotive: "آج چند لمحے قرآن کو دل کے قریب لاتے ہیں۔",
  goalRecitation:  "تلاوت بہتر کریں",
  goalRecitationDesc: "بڑے قُراء سے سیکھیں",
  goalRecitationMotive: "غور سے سنیں — قُراء آپ کو تجوید سکھا رہے ہیں۔",
  goalDaily:       "روزانہ کی عادت",
  goalDailyDesc:   "روز قرآن کے ساتھ وقت گزاریں",
  goalDailyMotive: "آج حاضر ہوں — چھوٹے قدم زندگی بھر کی محبت بناتے ہیں۔",
  goalExplore:     "بس دریافت کر رہا ہوں",
  goalExploreDesc: "ایک ایک آیت قرآن کو جانیں",
  goalExploreMotive: "ہر کوئز کچھ نیا دکھاتا ہے — جاری رکھیں۔",
  yourGoal: "آپ کا مقصد",
  changeGoal: "تبدیل کریں",

  streakLabel: "سلسلہ",
  streakMilestone3: "🔥 ۳ مسلسل — جاری رکھیں!",
  streakMilestone5: "🔥🔥 ۵ مسلسل — کمال!",
  streakMilestone10: "🔥🔥🔥 ۱۰ مسلسل — لاجواب!",

  voiceMode: "آواز موڈ",
  voiceListening: "سن رہا ہوں… سورت کا نام بولیں",
  voiceUnsupported: "اس براؤزر میں آواز دستیاب نہیں",
  voicePermissionError: "مائیکروفون کی اجازت نہیں",
  voiceNoMatch: "سمجھ نہیں آیا — دوبارہ کوشش کریں",
  voiceTapToSpeak: "آواز سے جواب دینے کے لیے مائیک دبائیں",

  relatedAyah: "متعلقہ آیت",
  playRelated: "متعلقہ آیت چلائیں",
  pauseRelated: "روکیں",
  loadingRelated: "لوڈ ہو رہا ہے…",
  relatedUnavailable: "آڈیو دستیاب نہیں",
};

const ar: Dict = {
  tagline: "اقرأ الآية واختر السورة الصحيحة.",
  chooseDifficulty: "اختر مستوى الصعوبة",
  easyLabel: "سهل",
  easyHint: "سور جزء عمّ القصيرة",
  normalLabel: "متوسط",
  normalHint: "سور مشهورة معروفة",
  hardLabel: "وضع الحافظ",
  hardHint: "آيات عميقة من السور ١–٧٧",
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

  onboardingTitle: "ما هدفك مع القرآن؟",
  onboardingSubtitle: "اختر ما يهمك أكثر — سنذكّرك به في الصفحة الرئيسية.",
  onboardingSkip: "تخطَّ الآن",
  onboardingContinue: "متابعة",
  goalMemorize:    "الحفظ",
  goalMemorizeDesc:"عزّز حفظك ومراجعتك",
  goalMemorizeMotive: "كل آية تتعرف عليها تقربك من الحفظ.",
  goalTranslation: "فهم الترجمة",
  goalTranslationDesc: "تعلّم معاني الآيات",
  goalTranslationMotive: "اقرأ بمعنى — دع كل كلمة تخاطبك.",
  goalSpiritual:   "تواصل روحي",
  goalSpiritualDesc: "ابنِ علاقة أعمق مع القرآن",
  goalSpiritualMotive: "لحظات اليوم تقرّب القرآن إلى قلبك.",
  goalRecitation:  "تحسين التلاوة",
  goalRecitationDesc: "درّب أذنك على القرّاء الكبار",
  goalRecitationMotive: "أنصت جيداً — القرّاء يعلمونك التجويد.",
  goalDaily:       "عادة يومية",
  goalDailyDesc:   "اقضِ وقتاً مع القرآن كل يوم",
  goalDailyMotive: "احضر اليوم — الخطوات اليومية الصغيرة تبني محبة العمر.",
  goalExplore:     "أستكشف فقط",
  goalExploreDesc: "اكتشف القرآن آية آية",
  goalExploreMotive: "كل اختبار يكشف جديداً — واصل الاستكشاف.",
  yourGoal: "هدفك",
  changeGoal: "تغيير",

  streakLabel: "متتالية",
  streakMilestone3: "🔥 ٣ متتالية — استمر!",
  streakMilestone5: "🔥🔥 ٥ متتالية — رائع!",
  streakMilestone10: "🔥🔥🔥 ١٠ متتالية — لا يُقهر!",

  voiceMode: "وضع الصوت",
  voiceListening: "أستمع… انطق اسم السورة",
  voiceUnsupported: "الصوت غير مدعوم في هذا المتصفح",
  voicePermissionError: "تم رفض إذن الميكروفون",
  voiceNoMatch: "لم أفهم — حاول مجدداً",
  voiceTapToSpeak: "اضغط الميكروفون للإجابة بصوتك",

  relatedAyah: "آية ذات صلة",
  playRelated: "تشغيل الآية ذات الصلة",
  pauseRelated: "إيقاف",
  loadingRelated: "جارٍ التحميل…",
  relatedUnavailable: "الصوت غير متاح الآن",
};

const DICTS: Record<Lang, Dict> = { en, ur, ar };

export function useT(): (key: keyof typeof en) => string {
  const lang = useLang();
  const dict = DICTS[lang] ?? en;
  return (key) => dict[key] ?? en[key] ?? String(key);
}
