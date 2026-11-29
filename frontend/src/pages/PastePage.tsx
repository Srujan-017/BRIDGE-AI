import { useState } from "react";
import { useTranslation } from "react-i18next";

import { toProblem } from "@/api/client";
import { useLimits } from "@/api/health";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { useExtract } from "@/features/capture/useExtract";
import { cn } from "@/lib/utils";

export function PastePage() {
  const { t, i18n } = useTranslation();
  const limits = useLimits();
  const extract = useExtract("paste");
  const [text, setText] = useState("");

  // Count characters the way the server does (code points, not UTF-16 units)
  const length = [...text].length;
  const tooLong = length > limits.maxChars;
  const number = new Intl.NumberFormat(i18n.language);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        extract.submit({ text });
      }}
    >
      <PageHeader title={t("paste.title")} />

      <div className="flex flex-col gap-1">
        <label htmlFor="document-text" className="font-semibold text-navy">
          {t("paste.label")}
        </label>
        <textarea
          id="document-text"
          value={text}
          onChange={(event) => {
            extract.reset();
            setText(event.target.value);
          }}
          rows={12}
          aria-describedby="character-count"
          aria-invalid={tooLong}
          className="w-full rounded-xl border-2 border-border p-3 aria-invalid:border-danger"
        />
        <p id="character-count" className={cn("text-sm", tooLong && "font-semibold text-danger")}>
          {t("paste.count", {
            count: number.format(length),
            max: number.format(limits.maxChars),
          })}
        </p>
      </div>

      <SendingNotice show={extract.isPending} />
      {tooLong && <ErrorBanner code="TEXT_TOO_LONG" />}
      {extract.error && <ErrorBanner code={toProblem(extract.error)} />}

      <Button type="submit" disabled={!text.trim() || tooLong || extract.isPending}>
        {t("paste.submit")}
      </Button>
    </form>
  );
}
