import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation, useMatches } from "react-router";

import { LanguageSwitcher } from "./LanguageSwitcher";
import { type Step, StepIndicator } from "./StepIndicator";

export function AppShell() {
  const { t } = useTranslation();
  const step = useMatches()
    .map((match) => (match.handle as { step?: Step } | undefined)?.step)
    .find(Boolean);

  // On a new screen, start at the top and move keyboard and screen reader focus with it
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus();
  }, [pathname]);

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
          <Link
            to="/"
            className="flex min-h-11 items-center font-heading text-xl font-bold tracking-wide text-navy"
          >
            Bridge<span className="text-blue-text">AI</span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main
        id="main"
        ref={main}
        tabIndex={-1}
        className="mx-auto w-full max-w-3xl flex-1 p-4 focus-visible:outline-none"
      >
        {step && <StepIndicator current={step} />}
        <Outlet />
      </main>

      <footer className="bg-navy-deep text-white">
        <p className="mx-auto max-w-3xl p-4 text-sm">{t("footer.disclaimer")}</p>
      </footer>
    </div>
  );
}
