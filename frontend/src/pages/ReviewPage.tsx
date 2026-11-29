import { Info, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { isLang } from "@/store/preferences";
import { useSession } from "@/store/session";

export function ReviewPage() {
  const { t } = useTranslation();
  const { result, source, setPageText, reset } = useSession();

  // Nothing is saved, so after a reload there is no document to review
  if (!result) return <Navigate to="/" replace />;

  const language = result.detectedLanguage;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("review.title")}>{t("review.body")}</PageHeader>

      {source === "sample" && (
        <p className="flex items-center gap-2 rounded-2xl bg-sky p-3 font-semibold text-navy">
          <Info aria-hidden="true" className="size-5 shrink-0" />
          {t("review.sample")}
        </p>
      )}
      {result.warnings.map((warning) => (
        <p key={warning.code} className="flex gap-2 rounded-2xl bg-warn-bg p-3 text-warn">
          <TriangleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
          {t(`warnings.${warning.code}`, { defaultValue: warning.message })}
        </p>
      ))}

      <p className="text-sm">
        {t("review.language", { language: t(`review.languages.${language}`) })}
      </p>

      {result.pages.map((page) => (
        <div key={page.number} className="flex flex-col gap-1">
          <label htmlFor={`page-${page.number}`} className="font-semibold text-navy">
            {t("review.pageLabel", { number: page.number })}
          </label>
          <textarea
            id={`page-${page.number}`}
            lang={isLang(language) ? language : undefined}
            value={page.text}
            onChange={(event) => setPageText(page.number, event.target.value)}
            rows={page.text ? 14 : 4}
            // The placeholder is in the interface language, not the document's
            placeholder={t("review.typeHere")}
            className="w-full rounded-xl border-2 border-border p-3"
          />
        </div>
      ))}

      <div className="flex flex-col gap-1">
        <Button disabled aria-describedby="explain-later">
          {t("review.explain")}
        </Button>
        <p id="explain-later" className="text-center text-sm">
          {t("review.explainLater")}
        </p>
      </div>
      <Button variant="outline" onClick={reset}>
        {t("review.startAgain")}
      </Button>
    </div>
  );
}
