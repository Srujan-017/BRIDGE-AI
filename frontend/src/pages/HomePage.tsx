import {
  Bookmark,
  Camera,
  ClipboardPaste,
  FileText,
  ListChecks,
  Lock,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { toProblem } from "@/api/client";
import { ApiStatus } from "@/components/ApiStatus";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SAMPLES } from "@/features/capture/samples";
import { useExtract } from "@/features/capture/useExtract";
import { LANGUAGES } from "@/store/preferences";

const CAPTURE_OPTIONS = [
  { key: "upload", Icon: Upload },
  { key: "scan", Icon: Camera },
  { key: "paste", Icon: ClipboardPaste },
] as const;

const STEPS = [
  { key: "understand", Icon: FileText },
  { key: "verify", Icon: ShieldCheck },
  { key: "act", Icon: ListChecks },
] as const;

export function HomePage() {
  const { t } = useTranslation();
  const sample = useExtract("sample");

  return (
    <div className="flex flex-col gap-8 py-4">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl sm:text-4xl">{t("app.tagline")}</h1>
        <p>{t("app.intro")}</p>
      </div>

      <section aria-labelledby="choose" className="flex flex-col gap-3">
        <h2 id="choose" className="text-xl">
          {t("home.chooseTitle")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {CAPTURE_OPTIONS.map(({ key, Icon }) => (
            <li key={key}>
              <Link
                to={`/${key}`}
                className="flex h-full items-center gap-3 rounded-2xl bg-navy p-4 text-white hover:bg-ink sm:flex-col sm:items-start"
              >
                <Icon aria-hidden="true" className="size-8 shrink-0 text-teal" />
                <span>
                  <span className="block font-semibold">{t(`home.${key}.title`)}</span>
                  <span className="block text-sm">{t(`home.${key}.body`)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="flex items-center gap-2 text-sm">
          <Lock aria-hidden="true" className="size-4 shrink-0" />
          {t("app.privacy")}
        </p>
      </section>

      <Button asChild variant="outline">
        <Link to="/saved">
          <Bookmark aria-hidden="true" />
          {t("saved.title")}
        </Link>
      </Button>

      <section aria-labelledby="samples" className="flex flex-col gap-3">
        <h2 id="samples" className="text-xl">
          {t("home.samples.title")}
        </h2>
        <p className="text-sm">{t("home.samples.note")}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SAMPLES.map(({ id, lang, text }) => (
            <li key={id}>
              <button
                type="button"
                disabled={sample.isPending}
                onClick={() => sample.submit({ text })}
                className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-border px-4 py-2 text-left font-semibold text-navy hover:bg-surface disabled:opacity-50"
              >
                {t(`home.samples.${id}`)}
                <span lang={lang} className="rounded-full bg-sky px-3 text-sm">
                  {LANGUAGES.find((language) => language.code === lang)?.label}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <SendingNotice show={sample.isPending} />
        {sample.error && <ErrorBanner code={toProblem(sample.error)} />}
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-3">
        <h2 id="how" className="text-xl">
          {t("home.howTitle")}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map(({ key, Icon }) => (
            <li key={key}>
              <Card className="h-full">
                <Icon aria-hidden="true" className="mb-2 size-7 text-blue-text" />
                <h3 className="text-lg">{t(`home.${key}.title`)}</h3>
                <p className="text-sm">{t(`home.${key}.body`)}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <ApiStatus />
    </div>
  );
}
