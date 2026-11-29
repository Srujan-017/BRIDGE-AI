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
const ROLES = ["student", "parent", "farmer", "senior", "other"] as const;
// Sent in English whatever the interface language: it is a note for the model
const ROLE_NOTES = {
  student: "I am a student.",
  parent: "I am a parent.",
  farmer: "I am a farmer.",
  senior: "I am a senior citizen.",
  other: "",
};

export function ExplainPanel() {
  const { t } = useTranslation();
  const lang = usePreferences((s) => s.lang);
  const hasText = useSession((s) => s.result?.pages.some((page) => page.text.trim()) ?? false);
  const level = usePreferences((s) => s.readingLevel);
  const setLevel = (readingLevel: ReadingLevel) => usePreferences.getState().set({ readingLevel });
  const [role, setRole] = useState<(typeof ROLES)[number] | "">("");
  const [more, setMore] = useState("");
  const about = `${role ? ROLE_NOTES[role] : ""} ${more.trim()}`.trim().slice(0, 300) || null;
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

      <details className="rounded-2xl border border-border p-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-navy">
          {t("about.title")}
        </summary>
        <div className="flex flex-col gap-3">
          <p className="text-sm">{t("about.note")}</p>
          <label className="flex flex-col gap-1">
            {t("about.role")}
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as typeof role)}
              className="min-h-11 rounded-xl border-2 border-border bg-background px-3"
            >
              <option value="">{t("about.none")}</option>
              {ROLES.map((value) => (
                <option key={value} value={value}>
                  {t(`about.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            {t("about.more")}
            <input
              value={more}
              maxLength={250}
              onChange={(event) => setMore(event.target.value)}
              className="min-h-11 rounded-xl border-2 border-border px-3"
            />
          </label>
        </div>
      </details>

      <Button
        disabled={!hasText || isPending}
        aria-describedby="ai-notice"
        onClick={() => explain(lang, level, about)}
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
