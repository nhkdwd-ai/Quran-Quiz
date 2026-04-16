import { useEffect, useRef, useState } from "react";
import { Languages, Check } from "lucide-react";
import { LANGUAGES, setLang, useLang, type Lang } from "@/lib/i18n";

export default function LanguageSwitcher() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const current = LANGUAGES.find(l => l.id === lang) ?? LANGUAGES[0];

  const choose = (id: Lang) => {
    setLang(id);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
      >
        <Languages className="w-3.5 h-3.5" />
        <span>{current.nativeLabel}</span>
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute top-full end-0 mt-1.5 min-w-[8.5rem] rounded-xl border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden z-50"
        >
          {LANGUAGES.map(l => {
            const active = l.id === lang;
            return (
              <li key={l.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => choose(l.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-sm text-left hover:bg-muted transition-colors ${
                    active ? "text-primary font-medium" : ""
                  }`}
                >
                  <span>{l.nativeLabel}</span>
                  {active && <Check className="w-3.5 h-3.5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
