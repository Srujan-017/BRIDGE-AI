import { type KeyboardEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate } from "react-router";

import { toProblem } from "@/api/client";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { SourceDrawer } from "@/features/results/Sources";
import { UnderstandTab } from "@/features/results/UnderstandTab";
import { useExplain } from "@/features/results/useExplain";
import { VerifyTab } from "@/features/results/VerifyTab";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/store/preferences";
import { useSession } from "@/store/session";

const TABS = ["understand", "verify"] as const;

export function ResultsPage() {
  const { t } = useTranslation();
  const uiLang = usePreferences((s) => s.lang);
  const { explanation, result } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]>("understand");
  const [highlighted, setHighlighted] = useState<string[] | null>(null);
  const again = useExplain();

  if (!explanation) return <Navigate to={result ? "/review" : "/"} replace />;

  const { analysis, segments } = explanation;
  const documentLang = result?.detectedLanguage;

  function arrows(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const next = TABS[(TABS.indexOf(tab) + 1) % TABS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("results.title")}>
        <span lang={analysis.lang}>{analysis.documentType}</span>
      </PageHeader>
      <p className="text-sm">{t("results.aiNote")}</p>

      {analysis.lang !== uiLang && (
        <div className="flex flex-col gap-2 rounded-2xl bg-sky p-3">
          <p className="text-navy">
            {t("results.other_language", { language: t(`review.languages.${analysis.lang}`) })}
          </p>
          <Button
            disabled={again.isPending}
            onClick={() => again.explain(uiLang, analysis.readingLevel)}
          >
            {t("results.again", { language: t(`review.languages.${uiLang}`) })}
          </Button>
          <SendingNotice show={again.isPending} label={t("review.explaining")} />
          {again.error && <ErrorBanner code={toProblem(again.error)} />}
        </div>
      )}

      <div role="tablist" aria-label={t("results.tabs")} className="grid grid-cols-2 gap-1">
        {TABS.map((name) => (
          <button
            key={name}
            id={`tab-${name}`}
            type="button"
            role="tab"
            aria-selected={tab === name}
            aria-controls="tab-panel"
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            onKeyDown={arrows}
            className={cn(
              "min-h-12 rounded-xl font-semibold",
              tab === name ? "bg-navy text-white" : "bg-surface text-navy",
            )}
          >
            {t(`results.${name}`)}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === "understand" ? (
          <UnderstandTab analysis={analysis} segments={segments} />
        ) : (
          <VerifyTab analysis={analysis} segments={segments} onShow={setHighlighted} />
        )}
      </div>

      <Button asChild variant="outline">
        <Link to="/review">{t("results.back")}</Link>
      </Button>

      {highlighted && (
        <SourceDrawer
          segments={segments}
          highlighted={highlighted}
          lang={documentLang === "other" ? undefined : documentLang}
          onClose={() => setHighlighted(null)}
        />
      )}
    </div>
  );
}
