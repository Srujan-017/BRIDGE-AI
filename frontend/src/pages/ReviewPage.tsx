import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { PageEditor } from "@/features/review/PageEditor";
import { isLang } from "@/store/preferences";
import { useSession } from "@/store/session";

export function ReviewPage() {
  const { t } = useTranslation();
  const { result, source, reset } = useSession();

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
      <p className="text-sm">
        {t("review.language", { language: t(`review.languages.${language}`) })}
      </p>

      {result.pages.map((page) => (
        <PageEditor
          key={page.number}
          page={page}
          lang={isLang(language) ? language : undefined}
          canRetake={source === "upload" || source === "scan"}
        />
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
