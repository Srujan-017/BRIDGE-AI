import { useTranslation } from "react-i18next";

import type { AnalyzeResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import { type EligibilityAnswer, useSession } from "@/store/session";

import { SourceChips } from "./Sources";

const ANSWERS: EligibilityAnswer[] = ["yes", "no", "unsure"];

/** The person checks each condition. The app counts the answers and never decides. */
export function EligibilityCheck({
  analysis,
  segments,
  onShow,
}: AnalyzeResponse & { onShow: (ids: string[]) => void }) {
  const { t } = useTranslation();
  const { answers, answer } = useSession();
  const { lang, eligibility } = analysis;
  if (eligibility.length === 0) return null;

  const count = (value: EligibilityAnswer) =>
    eligibility.filter((q) => answers[q.id] === value).length;
  const answered = eligibility.filter((q) => answers[q.id]).length;

  return (
    <section aria-labelledby="eligibility" className="flex flex-col gap-2">
      <h2 id="eligibility" className="text-xl">
        {t("eligibility.title")}
      </h2>
      <p className="text-sm">{t("eligibility.intro")}</p>

      {eligibility.map((question) => (
        <Card key={question.id} className="flex flex-col gap-2">
          <fieldset>
            <legend lang={lang} className="font-semibold text-navy">
              {question.question}
            </legend>
            <div className="flex flex-wrap gap-4">
              {ANSWERS.map((value) => (
                <label key={value} className="flex min-h-11 items-center gap-2">
                  <input
                    type="radio"
                    name={question.id}
                    className="size-5 accent-navy"
                    checked={answers[question.id] === value}
                    onChange={() => answer(question.id, value)}
                  />
                  {t(`eligibility.${value}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <SourceChips sources={question.sources} segments={segments} onShow={onShow} />
        </Card>
      ))}

      <div role="status" className="rounded-2xl bg-sky p-3 text-navy empty:hidden">
        {answered > 0 && (
          <>
            <p className="font-semibold">
              {t("eligibility.summary", { yes: count("yes"), total: eligibility.length })}
            </p>
            {count("no") > 0 && <p>{t("eligibility.someNo", { no: count("no") })}</p>}
            {count("unsure") > 0 && (
              <p>{t("eligibility.someUnsure", { unsure: count("unsure") })}</p>
            )}
            <p>{t("eligibility.decides")}</p>
          </>
        )}
      </div>
    </section>
  );
}
