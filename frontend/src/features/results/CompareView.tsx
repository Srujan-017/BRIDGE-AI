import { useTranslation } from "react-i18next";

import type { AnalyzeResponse } from "@/api/types";
import { Card } from "@/components/ui/card";

/** Original, simple and next step side by side (stacked on a phone). */
export function CompareView({ analysis, segments }: AnalyzeResponse) {
  const { t } = useTranslation();
  const { lang } = analysis;
  const heading = "text-sm font-semibold tracking-wide text-blue-text uppercase";

  return (
    <div className="flex flex-col gap-3">
      {analysis.sections.map((section) => {
        const original = segments.filter((s) =>
          section.sources.some((source) => source.segmentId === s.id),
        );
        return (
          <Card key={section.id}>
            <h3 lang={lang} className="mb-2 text-lg">
              {section.heading}
            </h3>
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <h4 className={heading}>{t("compare.original")}</h4>
                {original.map((segment) => (
                  <p key={segment.id}>{segment.text}</p>
                ))}
              </div>
              <div>
                <h4 className={heading}>{t("compare.simple")}</h4>
                <p lang={lang}>{section.simple}</p>
              </div>
              <div>
                <h4 className={heading}>{t("compare.next")}</h4>
                <p lang={section.next ? lang : undefined}>{section.next ?? t("compare.nothing")}</p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
