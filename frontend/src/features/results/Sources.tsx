import { FileSearch, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import type { Segment, SourceRef } from "@/api/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Buttons that point at the sentences something came from. */
export function SourceChips({
  sources,
  segments,
  onShow,
}: {
  sources: SourceRef[];
  segments: Segment[];
  onShow: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const known = [...new Set(sources.map((s) => s.segmentId))].flatMap(
    (id) => segments.find((segment) => segment.id === id) ?? [],
  );

  return (
    <div className="flex flex-wrap gap-2">
      {known.map((segment) => (
        <button
          key={segment.id}
          type="button"
          onClick={() => onShow(known.map((s) => s.id))}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-sky px-3 text-sm font-semibold text-navy"
        >
          <FileSearch aria-hidden="true" className="size-4" />
          {t("results.source", { page: segment.page, line: segment.id.split("-s")[1] })}
        </button>
      ))}
    </div>
  );
}

/** The whole original, with the cited sentences highlighted and scrolled into view. */
export function SourceDrawer({
  segments,
  highlighted,
  lang,
  onClose,
}: {
  segments: Segment[];
  highlighted: string[];
  lang: string | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
    first.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={t("results.drawer")}
      className="m-auto max-h-[85dvh] w-[min(40rem,calc(100%-1rem))] rounded-2xl px-4 pb-4 text-foreground backdrop:bg-ink/60"
    >
      <div className="sticky top-0 flex items-center justify-between gap-2 bg-background pt-4 pb-2">
        <h2 className="text-xl">{t("results.drawer")}</h2>
        <Button variant="outline" onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
          {t("results.close")}
        </Button>
      </div>
      <div lang={lang}>
        {segments.map((segment) => {
          const marked = highlighted.includes(segment.id);
          return (
            <p
              key={segment.id}
              ref={segment.id === highlighted[0] ? first : undefined}
              aria-current={marked ? "true" : undefined}
              className={cn(
                "rounded-lg border-l-4 border-transparent px-2 py-1",
                marked && "border-blue-text bg-sky font-semibold",
              )}
            >
              {segment.text}
            </p>
          );
        })}
      </div>
    </dialog>
  );
}
