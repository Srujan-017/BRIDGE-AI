import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { PageHeader } from "@/components/PageHeader";

const SECTIONS = ["server", "ai", "numbers", "device", "reports", "voice", "delete"] as const;

export function PrivacyPage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("privacy.title")}>{t("privacy.intro")}</PageHeader>

      {SECTIONS.map((key) => (
        <section key={key}>
          <h2 className="text-lg">{t(`privacy.${key}.title`)}</h2>
          <p>{t(`privacy.${key}.body`)}</p>
        </section>
      ))}

      <a
        href="https://ai.google.dev/gemini-api/terms"
        rel="noreferrer"
        target="_blank"
        className="flex min-h-11 items-center font-semibold text-blue-text underline"
      >
        {t("privacy.terms")}
      </a>
      <Link to="/settings" className="flex min-h-11 items-center font-semibold text-blue-text">
        {t("settings.title")}
      </Link>
    </div>
  );
}
