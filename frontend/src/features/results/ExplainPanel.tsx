import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { toProblem } from "@/api/client";
import type { ReadingLevel } from "@/api/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/store/preferences";
import { useSession } from "@/store/session";

import { useExplain } from "./useExplain";

const LEVELS: ReadingLevel[] = ["simple", "very_simple"];

export function ExplainPanel() {
  const { t } = useTranslation();
  const lang = usePreferences((s) => s.lang);
  const hasText = useSession((s) => s.result?.pages.some((page) => page.text.trim()) ?? false);
  const [level, setLevel] = useState<ReadingLevel>("simple");
  const { explain, cancel, isPending, error } = useExplain();

  return (
    <div className="flex flex-col gap-2">
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="font-semibold text-navy">{t("level.label")}</legend>
        {LEVELS.map((value) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="reading-level"
              className="size-5 accent-navy"
              checked={level === value}
              onChange={() => setLevel(value)}
            />
            {t(`level.${value}`)}
          </label>
        ))}
      </fieldset>

      <Button
        disabled={!hasText || isPending}
        aria-describedby="ai-notice"
        onClick={() => explain(lang, level)}
      >
        <Sparkles aria-hidden="true" />
        {t("review.explain")}
      </Button>
      <p id="ai-notice" className="text-center text-sm">
        {t("review.aiNotice")}
      </p>

      <SendingNotice show={isPending} label={t("review.explaining")} />
      {isPending && (
        <Button variant="outline" onClick={cancel}>
          {t("review.cancel")}
        </Button>
      )}
      {error && <ErrorBanner code={toProblem(error)} />}
    </div>
  );
}
