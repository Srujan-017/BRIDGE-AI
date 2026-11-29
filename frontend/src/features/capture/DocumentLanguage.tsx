import { useTranslation } from "react-i18next";

import type { Lang } from "@/api/types";
import { isLang, LANGUAGES } from "@/store/preferences";

/** Which language the paper is written in, for scanning. Usually left on automatic. */
export function DocumentLanguage({
  value,
  onChange,
}: {
  value: Lang | null;
  onChange: (value: Lang | null) => void;
}) {
  const { t } = useTranslation();

  return (
    <label className="flex flex-col gap-1 font-semibold text-navy">
      {t("docLanguage.label")}
      <select
        value={value ?? "auto"}
        onChange={(event) => onChange(isLang(event.target.value) ? event.target.value : null)}
        className="min-h-11 rounded-xl border-2 border-border bg-background px-3 font-normal"
      >
        <option value="auto">{t("docLanguage.auto")}</option>
        {LANGUAGES.map(({ code, label }) => (
          <option key={code} value={code} lang={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
