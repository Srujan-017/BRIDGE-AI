import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useHealth } from "@/api/health";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** Developers always see it; everyone else only when the service cannot be reached. */
export function ApiStatus() {
  const { t, i18n } = useTranslation();
  const { data, isPending, isError, refetch } = useHealth();

  // Show "offline" even if an earlier check succeeded
  const state = isError ? "offline" : isPending ? "checking" : "online";
  if (!import.meta.env.DEV && state !== "offline") return null;
  const Icon = { checking: LoaderCircle, online: CircleCheck, offline: CircleAlert }[state];

  const languageNames = new Intl.DisplayNames([i18n.language], { type: "language" });
  const ocrCodes: Record<string, string> = { eng: "en", kan: "kn", hin: "hi" };
  const ocrLanguages = (data?.ocrLanguages ?? [])
    .map((code) => languageNames.of(ocrCodes[code] ?? code) ?? code)
    .join(", ");

  return (
    <Card aria-label={t("status.label")} role="region" className="flex flex-col gap-2">
      {/* Icon and words together: status is never shown by colour alone */}
      <p role="status" className="flex items-center gap-2 font-semibold text-navy">
        <Icon
          aria-hidden="true"
          className={
            state === "offline"
              ? "size-6 text-danger"
              : state === "online"
                ? "size-6 rounded-full bg-teal text-navy"
                : "size-6 animate-spin"
          }
        />
        {t(`status.${state}`)}
      </p>

      {state === "online" && data && (
        <ul className="text-sm">
          <li>
            {ocrLanguages
              ? t("status.ocrReady", { languages: ocrLanguages })
              : t("status.ocrMissing")}
          </li>
          {!data.modelConfigured && <li>{t("status.aiMissing")}</li>}
        </ul>
      )}

      {state === "offline" && (
        <Button variant="outline" className="self-start" onClick={() => void refetch()}>
          {t("status.retry")}
        </Button>
      )}
    </Card>
  );
}
