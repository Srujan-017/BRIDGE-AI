import type { TFunction } from "i18next";

import type { Analysis } from "@/api/types";

/** The explanation as plain text, for copying and sharing. Warnings travel with it. */
export function asText(analysis: Analysis, t: TFunction): string {
  const lines = [analysis.documentType, "", analysis.summary.text];

  if (analysis.keyDetails.length) {
    lines.push("", t("results.verify"));
    for (const d of analysis.keyDetails) {
      const check = d.verified && !d.flags.length ? "" : ` (${t("results.unchecked")})`;
      lines.push(`- ${d.label}: ${d.value}${check}`);
    }
  }
  if (analysis.checklist.length) {
    lines.push("", t("results.act"));
    for (const step of analysis.checklist) lines.push(`${step.order}. ${step.action}`);
  }
  lines.push("", t("results.aiNote"));
  return lines.join("\n");
}
