import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { Button } from "./ui/button";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-start gap-2">
      <Button asChild variant="ghost" className="-ml-3">
        <Link to="/">
          <ArrowLeft aria-hidden="true" />
          {t("common.back")}
        </Link>
      </Button>
      <h1 className="text-2xl sm:text-3xl">{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
