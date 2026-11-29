import { CalendarPlus, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { AnalyzeResponse, ChecklistItem } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { download, toCalendar } from "@/features/checklist/ics";
import { ReadAloud } from "@/features/voice/ReadAloud";
import { cn } from "@/lib/utils";
import { useSession } from "@/store/session";

import { EligibilityCheck } from "./EligibilityCheck";
import { SourceChips } from "./Sources";

function formatDate(iso: string, lang: string) {
  const options = { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" } as const;
  return new Intl.DateTimeFormat(`${lang}-IN`, options).format(new Date(`${iso}T00:00:00Z`));
}

export function ActTab({
  analysis,
  segments,
  onShow,
}: AnalyzeResponse & { onShow: (ids: string[]) => void }) {
  const { t, i18n } = useTranslation();
  const { done, toggleDone } = useSession();
  const { lang, checklist } = analysis;
  const finished = checklist.filter((step) => done.includes(step.id)).length;

  function addToCalendar(step: ChecklistItem) {
    const event = {
      date: step.dueDate!,
      title: step.action,
      description: t("act.calendarNote"),
      uid: `${step.id}-${step.dueDate}-${Date.now()}`,
    };
    download("deadline.ics", toCalendar(event), "text/calendar");
  }

  return (
    <div className="flex flex-col gap-3">
      {checklist.length === 0 ? (
        <p>{t("act.none")}</p>
      ) : (
        <>
          <div>
            <p id="progress-label" className="font-semibold text-navy">
              {t("act.progress", { done: finished, total: checklist.length })}
            </p>
            <progress
              aria-labelledby="progress-label"
              value={finished}
              max={checklist.length}
              className="h-3 w-full accent-navy"
            />
          </div>

          <ReadAloud
            id="checklist"
            lang={lang}
            texts={checklist.map((step) => `${step.order}. ${step.action}.`)}
          />

          <ol className="flex flex-col gap-2">
            {checklist.map((step) => {
              const ticked = done.includes(step.id);
              return (
                <li key={step.id}>
                  <Card className="flex flex-col gap-2">
                    <label className="flex min-h-11 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 size-6 shrink-0 accent-navy"
                        checked={ticked}
                        onChange={() => toggleDone(step.id)}
                      />
                      <span lang={lang} className="flex flex-col">
                        <span
                          className={cn("font-semibold text-navy", ticked && "line-through")}
                        >
                          {step.order}. {step.action}
                        </span>
                        {step.details && <span className="text-sm">{step.details}</span>}
                      </span>
                    </label>

                    {step.dueDate && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-sky px-3 py-1 text-sm font-semibold text-navy">
                          {t("act.due", { date: formatDate(step.dueDate, i18n.language) })}
                        </span>
                        <Button variant="outline" onClick={() => addToCalendar(step)}>
                          <CalendarPlus aria-hidden="true" />
                          {t("act.calendar")}
                        </Button>
                      </div>
                    )}
                    {step.confirmNote && (
                      <p lang={lang} className="text-sm">
                        {step.confirmNote}
                      </p>
                    )}
                    {step.flags.map((flag) => (
                      <p key={flag} className="flex gap-2 rounded-xl bg-warn-bg p-2 text-sm text-warn">
                        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        {t(`flags.${flag}`)}
                      </p>
                    ))}
                    <SourceChips sources={step.sources} segments={segments} onShow={onShow} />
                  </Card>
                </li>
              );
            })}
          </ol>
          <p className="text-sm">{t("act.confirm")}</p>
        </>
      )}

      <EligibilityCheck analysis={analysis} segments={segments} onShow={onShow} />
    </div>
  );
}
