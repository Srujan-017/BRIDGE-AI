import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation, useMatches } from "react-router";

import { DemoNotice } from "./DemoNotice";
import { FeedbackButton } from "./FeedbackButton";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { OfflineNotice } from "./OfflineNotice";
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

      <header className="border-b border-border print:hidden">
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
      <OfflineNotice />
      <DemoNotice />

      <main
        id="main"
        ref={main}
        tabIndex={-1}
        className="mx-auto w-full max-w-3xl flex-1 p-4 focus-visible:outline-none"
      >
        {step && (
          <div className="print:hidden">
            <StepIndicator current={step} />
          </div>
        )}
        <Outlet />
      </main>

      <footer className="bg-navy-deep text-white print:hidden">
        <div className="mx-auto flex max-w-3xl flex-col items-start gap-3 p-4">
          <p className="text-sm">{t("footer.disclaimer")}</p>
          <nav className="flex flex-wrap gap-4">
            {(["settings", "privacy"] as const).map((page) => (
              <Link key={page} to={`/${page}`} className="flex min-h-11 items-center underline">
                {t(`${page}.title`)}
              </Link>
            ))}
          </nav>
          <FeedbackButton />
        </div>
      </footer>
    </div>
  );
}
