import { useEffect } from "react";
import { Link } from "wouter";
import { BookOpen } from "lucide-react";
import LanguageSwitcher from "@/components/language-switcher";
import { isRtl, useLang, useT } from "@/lib/i18n";

export default function Layout({ children }: { children: React.ReactNode }) {
  const lang = useLang();
  const t = useT();
  const rtl = isRtl(lang);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = rtl ? "rtl" : "ltr";
  }, [lang, rtl]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans">
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/95 backdrop-blur">
        <div className="container mx-auto max-w-2xl flex h-14 items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="bg-primary/10 p-1.5 rounded-lg group-hover:bg-primary/15 transition-colors">
              <BookOpen className="h-4 w-4 text-primary" />
            </div>
            <span className="font-bold text-base tracking-tight">QuranQuiz</span>
          </Link>
          <div className="ms-auto">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>

      <footer className="border-t border-border/60 py-4">
        <div className="container mx-auto max-w-2xl px-4 text-center">
          <p className="text-xs text-muted-foreground">
            {t("poweredBy")}{" "}
            <a
              href="https://quran.foundation"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              Quran Foundation API
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
