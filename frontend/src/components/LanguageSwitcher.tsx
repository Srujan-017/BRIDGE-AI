import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";
import { LANGUAGES, usePreferences } from "@/store/preferences";

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { lang, setLang } = usePreferences();

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className="inline-flex rounded-xl border border-border bg-background p-1"
    >
      {LANGUAGES.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn(
            "min-h-11 min-w-11 rounded-lg px-3 text-sm font-semibold",
            lang === code ? "bg-navy text-white" : "text-navy hover:bg-surface",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
