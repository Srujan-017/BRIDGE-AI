import { useTranslation } from "react-i18next";

import type { Analysis } from "@/api/types";

/** What appears on paper or in the PDF: everything, whichever tab is open. */
export function PrintView({ analysis }: { analysis: Analysis }) {
  const { t } = useTranslation();

  return (
    <div aria-hidden="true" lang={analysis.lang} className="hidden print:block">
      <h1 className="text-2xl">{analysis.documentType}</h1>
      <p>{analysis.summary.text}</p>
      {analysis.sections.map((section) => (
        <section key={section.id} className="mt-3">
          <h2 className="text-lg">{section.heading}</h2>
          <p>{section.simple}</p>
        </section>
      ))}
      {analysis.keyDetails.length > 0 && (
        <ul className="mt-3 list-disc pl-5">
          {analysis.keyDetails.map((d) => (
            <li key={d.id}>
              {d.label}: {d.value}
              {(!d.verified || d.flags.length > 0) && ` (${t("results.unchecked")})`}
            </li>
          ))}
        </ul>
      )}
      {analysis.checklist.length > 0 && (
        <ul className="mt-3">
          {analysis.checklist.map((step) => (
            <li key={step.id}>
              ☐ {step.order}. {step.action}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm">{t("results.aiNote")}</p>
    </div>
  );
}
