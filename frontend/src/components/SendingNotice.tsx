import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

/** Always in the page, so screen readers announce it when the text appears. */
export function SendingNotice({ show, label }: { show: boolean; label?: string }) {
  const { t } = useTranslation();

  return (
    <p role="status" className="flex items-center gap-2 font-semibold text-navy empty:hidden">
      {show && (
        <>
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          {label ?? t("common.sending")}
        </>
      )}
    </p>
  );
}
