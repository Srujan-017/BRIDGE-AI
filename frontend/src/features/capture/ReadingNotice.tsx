import { useTranslation } from "react-i18next";

import type { ProgressEvent } from "@/api/types";
import { SendingNotice } from "@/components/SendingNotice";

/** "Scanning page 2 of 5" while the server works through a document. */
export function ReadingNotice({
  pending,
  progress,
}: {
  pending: boolean;
  progress: ProgressEvent | null;
}) {
  const { t } = useTranslation();
  const label = progress
    ? t(`common.${progress.stage}`, { page: progress.page, total: progress.total })
    : undefined;

  return <SendingNotice show={pending} label={label} />;
}
