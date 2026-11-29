import { CircleCheck, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { AnalyzeResponse, KeyDetail } from "@/api/types";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { SourceChips } from "./Sources";

const CATEGORIES: KeyDetail["category"][] = [
  "date",
  "amount",
  "requirement",
  "eligibility",
  "document",
  "contact",
  "reference",
];

export function VerifyTab({
  analysis,
  segments,
  onShow,
}: AnalyzeResponse & { onShow: (ids: string[]) => void }) {
  const { t } = useTranslation();
  const { lang, keyDetails, uncertainties, otherMentions } = analysis;
  const attention = uncertainties.length + keyDetails.filter((d) => d.flags.length > 0).length;
  const others = [...otherMentions.dates, ...otherMentions.amounts];

  return (
    <div className="flex flex-col gap-3">
      <p
        className={cn(
          "flex gap-2 rounded-2xl p-3 font-semibold",
          attention ? "bg-warn-bg text-warn" : "bg-surface text-navy",
        )}
      >
        {attention ? (
          <TriangleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
        ) : (
          <CircleCheck aria-hidden="true" className="mt-1 size-5 shrink-0" />
        )}
        {attention
          ? t("results.attention", { count: attention })
          : t(keyDetails.length ? "results.allClear" : "results.noDetails")}
      </p>

      {uncertainties.map((item) => (
        <Card key={item.id} className="flex flex-col gap-2 border-warn">
          {/* Warnings raised by our own checks are translated here; the AI's are already */}
          <p lang={item.code ? undefined : lang}>
            {item.code ? t(`uncertain.${item.code}`, { defaultValue: item.message }) : item.message}
          </p>
          <SourceChips sources={item.sources} segments={segments} onShow={onShow} />
        </Card>
      ))}

      {CATEGORIES.map((category) => {
        const items = keyDetails.filter((d) => d.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category} className="flex flex-col gap-2">
            <h2 className="text-lg">{t(`category.${category}`)}</h2>
            {items.map((detail) => (
              <Card key={detail.id} className="flex flex-col gap-2">
                <div lang={lang}>
                  <p className="text-sm">{detail.label}</p>
                  <p className="font-semibold text-navy">{detail.value}</p>
                  {detail.note && <p className="text-sm">{detail.note}</p>}
                </div>
                {/* Icon and words, so the state does not depend on colour */}
                <p
                  className={cn(
                    "flex items-center gap-1.5 text-sm font-semibold",
                    detail.verified ? "text-navy" : "text-warn",
                  )}
                >
                  {detail.verified ? (
                    <CircleCheck aria-hidden="true" className="size-5 rounded-full bg-teal" />
                  ) : (
                    <TriangleAlert aria-hidden="true" className="size-5" />
                  )}
                  {t(detail.verified ? "results.checked" : "results.unchecked")}
                </p>
                {detail.flags.map((flag) => (
                  <p key={flag} className="rounded-xl bg-warn-bg p-2 text-sm text-warn">
                    {t(`flags.${flag}`)}
                  </p>
                ))}
                <SourceChips sources={detail.sources} segments={segments} onShow={onShow} />
              </Card>
            ))}
          </section>
        );
      })}

      {others.length > 0 && (
        <Card>
          <h2 className="text-lg">{t("results.others")}</h2>
          <ul className="list-disc pl-5">
            {others.map((value) => (
              <li key={value}>{value}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
