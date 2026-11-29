import { Presentation } from "lucide-react";
import { useTranslation } from "react-i18next";

import { usePreferences } from "@/store/preferences";

import { Button } from "./ui/button";

/** Demo mode is never silent: recorded replies must not pass for live ones. */
export function DemoNotice() {
  const { t } = useTranslation();
  const on = usePreferences((s) => s.demoMode);
  if (!on) return null;

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 bg-sky p-2 text-navy print:hidden">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Presentation aria-hidden="true" className="size-5 shrink-0" />
        {t("demo.notice")}
      </p>
      <Button variant="outline" onClick={() => usePreferences.getState().set({ demoMode: false })}>
        {t("demo.off")}
      </Button>
    </div>
  );
}
