import { MessageCircleQuestion } from "lucide-react";
import { type KeyboardEvent, lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate } from "react-router";

import { toProblem } from "@/api/client";
import type { AnalyzeResponse } from "@/api/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { ActTab } from "@/features/results/ActTab";
import { SourceDrawer } from "@/features/results/Sources";
import { UnderstandTab } from "@/features/results/UnderstandTab";
import { useTranslated } from "@/features/results/useTranslated";
import { VerifyTab } from "@/features/results/VerifyTab";
import { PrintView } from "@/features/saved/PrintView";
import { SavePanel } from "@/features/saved/SavePanel";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/store/preferences";
import { useSession } from "@/store/session";

const ChatSheet = lazy(async () => ({
  default: (await import("@/features/ask/ChatSheet")).ChatSheet,
}));

const TABS = ["understand", "verify", "act"] as const;

export function ResultsPage() {
  const { explanation, result } = useSession();
  if (!explanation) return <Navigate to={result ? "/review" : "/"} replace />;
  return <Results explanation={explanation} />;
}

function Results({ explanation }: { explanation: AnalyzeResponse }) {
  const { t } = useTranslation();
  const uiLang = usePreferences((s) => s.lang);
  const { result, explanationId } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]>("understand");
  const [highlighted, setHighlighted] = useState<string[] | null>(null);
  const [asking, setAsking] = useState(false);
  const { segments } = explanation;
  const translation = useTranslated(explanation.analysis, explanationId, uiLang);
  const { analysis } = translation;
  const documentLang = result?.detectedLanguage;

  function arrows(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <>
    <PrintView analysis={analysis} />
    <div className="flex flex-col gap-4 print:hidden">
      <PageHeader title={t("results.title")}>
        <span lang={analysis.lang}>{analysis.documentType}</span>
      </PageHeader>
      <p className="text-sm">{t("results.aiNote")}</p>

      <SendingNotice show={translation.isTranslating} label={t("results.translating")} />
      {translation.error && (
        <>
          <ErrorBanner code={toProblem(translation.error)} />
          <Button onClick={translation.retry}>{t("status.retry")}</Button>
        </>
      )}

      <div role="tablist" aria-label={t("results.tabs")} className="grid grid-cols-3 gap-1">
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
              // Long Kannada words must wrap, not spill out of a narrow tab
              "min-h-12 min-w-0 rounded-xl px-1 py-1 text-sm leading-snug font-semibold wrap-anywhere sm:text-base",
              tab === name ? "bg-navy text-white" : "bg-surface text-navy",
            )}
          >
            {t(`results.${name}`)}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === "understand" && <UnderstandTab analysis={analysis} segments={segments} />}
        {tab === "verify" && (
          <VerifyTab analysis={analysis} segments={segments} onShow={setHighlighted} />
        )}
        {tab === "act" && (
          <ActTab analysis={analysis} segments={segments} onShow={setHighlighted} />
        )}
      </div>

      <SavePanel analysis={analysis} />

      <Button asChild variant="outline">
        <Link to="/review">{t("results.back")}</Link>
      </Button>

      {/* Stays within reach while scrolling */}
      <Button className="sticky bottom-3 shadow-lg" onClick={() => setAsking(true)}>
        <MessageCircleQuestion aria-hidden="true" />
        {t("ask.title")}
      </Button>

      {asking && (
        <Suspense fallback={null}>
        <ChatSheet
          segments={segments}
          lang={uiLang}
          onShow={setHighlighted}
          onClose={() => setAsking(false)}
        />
        </Suspense>
      )}

      {highlighted && (
        <SourceDrawer
          segments={segments}
          highlighted={highlighted}
          lang={documentLang === "other" ? undefined : documentLang}
          onClose={() => setHighlighted(null)}
        />
      )}
    </div>
    </>
  );
}
