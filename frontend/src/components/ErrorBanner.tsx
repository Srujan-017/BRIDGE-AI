import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ProblemCode } from "@/api/client";
import { useLimits } from "@/api/health";

/** What went wrong and what to do next, in the user's language. */
export function ErrorBanner({ code, fileName }: { code: ProblemCode; fileName?: string }) {
  const { t, i18n } = useTranslation();
  const limits = useLimits();
  const values = {
    maxMb: limits.maxUploadMb,
    maxFiles: limits.maxFiles,
    maxPages: limits.maxPages,
    maxChars: new Intl.NumberFormat(i18n.language).format(limits.maxChars),
  };

  return (
    <div role="alert" className="flex gap-3 rounded-2xl border-2 border-danger p-4">
      <CircleAlert aria-hidden="true" className="size-6 shrink-0 text-danger" />
      <div>
        <p className="font-semibold text-danger">{t(`errors.${code}.title`)}</p>
        {fileName && <p className="text-sm break-all">{t("errors.fileName", { name: fileName })}</p>}
        <p>{t(`errors.${code}.next`, values)}</p>
      </div>
    </div>
  );
}
