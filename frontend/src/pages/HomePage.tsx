import { FileText, ListChecks, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

import { ApiStatus } from "@/components/ApiStatus";
import { Card } from "@/components/ui/card";

const STEPS = [
  { key: "understand", Icon: FileText },
  { key: "verify", Icon: ShieldCheck },
  { key: "act", Icon: ListChecks },
] as const;

export function HomePage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6 py-4">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl sm:text-4xl">{t("app.tagline")}</h1>
        <p>{t("app.intro")}</p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ key, Icon }) => (
          <li key={key}>
            <Card className="h-full">
              <Icon aria-hidden="true" className="mb-2 size-7 text-blue-text" />
              <h2 className="text-lg">{t(`home.${key}.title`)}</h2>
              <p className="text-sm">{t(`home.${key}.body`)}</p>
            </Card>
          </li>
        ))}
      </ol>

      <p className="rounded-2xl bg-sky p-4 text-navy">{t("home.comingSoon")}</p>
      <ApiStatus />
    </div>
  );
}
