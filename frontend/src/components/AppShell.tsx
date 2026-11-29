import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router";

import { LanguageSwitcher } from "./LanguageSwitcher";

export function AppShell() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded-lg focus:bg-navy focus:p-3 focus:text-white"
      >
        {t("app.skipToContent")}
      </a>

      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 p-4">
          <Link to="/" className="font-heading text-xl font-bold tracking-wide text-navy">
            Bridge<span className="text-blue-text">AI</span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 p-4">
        <Outlet />
      </main>

      <footer className="bg-navy-deep text-white">
        <p className="mx-auto max-w-3xl p-4 text-sm">{t("footer.disclaimer")}</p>
      </footer>
    </div>
  );
}
