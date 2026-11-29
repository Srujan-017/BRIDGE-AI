import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { AnalyzeResponse, SourceRef } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReadAloud } from "@/features/voice/ReadAloud";

import { CompareView } from "./CompareView";

export function UnderstandTab({ analysis, segments }: AnalyzeResponse) {
  const { t } = useTranslation();
  const { lang } = analysis;
  const [compare, setCompare] = useState(false);
  const original = (sources: SourceRef[]) =>
    segments.filter((segment) => sources.some((s) => s.segmentId === segment.id));

  // AI text is always rendered as plain text, never as HTML
  return (
    <div className="flex flex-col gap-3">
      <Card className="bg-sky">
        <h2 className="text-xl">{t("results.summary")}</h2>
        <p lang={lang}>{analysis.summary.text}</p>
      </Card>

      <ReadAloud
        id="explanation"
        lang={lang}
        texts={[
          analysis.summary.text,
          ...analysis.sections.flatMap((s) => [s.heading + ".", s.simple]),
        ]}
      />

      {analysis.sections.length > 0 && (
        <Button variant="outline" aria-pressed={compare} onClick={() => setCompare(!compare)}>
          {t(compare ? "compare.off" : "compare.on")}
        </Button>
      )}
      {compare && <CompareView analysis={analysis} segments={segments} />}

      {(compare ? [] : analysis.sections).map((section) => (
        <Card key={section.id}>
          <h3 lang={lang} className="text-lg">
            {section.heading}
          </h3>
          <p lang={lang}>{section.simple}</p>
          {original(section.sources).length > 0 && (
            <details className="mt-2">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-blue-text">
                {t("results.original")}
              </summary>
              <blockquote className="border-l-4 border-border pl-3">
                {original(section.sources).map((segment) => (
                  <p key={segment.id}>{segment.text}</p>
                ))}
              </blockquote>
            </details>
          )}
        </Card>
      ))}

      {analysis.glossary.length > 0 && (
        <Card>
          <h2 className="text-lg">{t("results.glossary")}</h2>
          <dl lang={lang}>
            {analysis.glossary.map(({ term, meaning }) => (
              <div key={term} className="mt-2">
                <dt className="font-semibold text-navy">{term}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
    </div>
  );
}
