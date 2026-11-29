import { CircleAlert, FileText, Upload, X } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { type ProblemCode, toProblem } from "@/api/client";
import { useLimits } from "@/api/health";
import type { Lang } from "@/api/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { DocumentLanguage } from "@/features/capture/DocumentLanguage";
import { ACCEPT, fileProblem, formatSize, selectionProblem } from "@/features/capture/fileRules";
import { prepareImage } from "@/features/capture/prepareImage";
import { ReadingNotice } from "@/features/capture/ReadingNotice";
import { useExtract } from "@/features/capture/useExtract";
import { cn } from "@/lib/utils";

interface Item {
  id: number;
  name: string;
  file: File | null; // null while it is being prepared
  problem: ProblemCode | null;
}

export function UploadPage() {
  const { t, i18n } = useTranslation();
  const limits = useLimits();
  const extract = useExtract("upload");
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [docLanguage, setDocLanguage] = useState<Lang | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const nextId = useRef(0);

  async function add(list: FileList | null) {
    const incoming = Array.from(list ?? [], (original) => ({ id: nextId.current++, original }));
    extract.reset();
    setItems((current) => [
      ...current,
      ...incoming.map(({ id, original }) => ({
        id,
        name: original.name,
        file: null,
        problem: null,
      })),
    ]);
    // One at a time, so several large photos do not exhaust a phone's memory
    for (const { id, original } of incoming) {
      const file = await prepareImage(original);
      const problem = fileProblem(file, limits);
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, file, problem } : item)),
      );
    }
  }

  function remove(id: number) {
    extract.reset();
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void add(event.dataTransfer.files);
  }

  const files = items.flatMap((item) => (item.file ? [item.file] : []));
  const preparing = files.length < items.length;
  const tooMuch = selectionProblem(files, limits);
  const ready =
    files.length > 0 && !preparing && !tooMuch && items.every((item) => item.problem === null);
  // The server counts files in the order they were sent, which is the order shown
  const errorIndex = (extract.error as { fileIndex?: number | null } | null)?.fileIndex;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("upload.title")}>
        {t("upload.formats", { ...limits, maxMb: limits.maxUploadMb })}
      </PageHeader>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cn(
          "flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border p-8 text-center",
          dragging && "border-blue-text bg-sky",
        )}
      >
        <Upload aria-hidden="true" className="size-10 text-blue-text" />
        <Button onClick={() => input.current?.click()}>{t("upload.choose")}</Button>
        <p className="text-sm">{t("upload.drop")}</p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(event) => {
            void add(event.target.files);
            event.target.value = ""; // so the same file can be chosen again
          }}
        />
      </div>

      {items.length > 0 && (
        <ul aria-label={t("upload.selected")} className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3"
            >
              <FileText aria-hidden="true" className="size-6 shrink-0 text-blue-text" />
              <div className="min-w-0 flex-1">
                <p className="break-all text-navy">{item.name}</p>
                {item.file && <p className="text-sm">{formatSize(item.file.size, i18n.language)}</p>}
                {item.problem && (
                  <p className="flex items-center gap-1 text-sm font-semibold text-danger">
                    <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
                    {t(`errors.${item.problem}.title`)}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                className="min-w-11 px-0"
                aria-label={t("common.remove", { name: item.name })}
                onClick={() => remove(item.id)}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <SendingNotice show={preparing} label={t("upload.preparing")} />
      <ReadingNotice pending={extract.isPending} progress={extract.progress} />
      {tooMuch && <ErrorBanner code={tooMuch} />}
      {extract.error && (
        <ErrorBanner
          code={toProblem(extract.error)}
          fileName={errorIndex == null ? undefined : items[errorIndex]?.name}
        />
      )}

      <DocumentLanguage value={docLanguage} onChange={setDocLanguage} />
      <Button
        disabled={!ready || extract.isPending}
        onClick={() => extract.submit({ files, docLanguage })}
      >
        {t("upload.read")}
      </Button>
    </div>
  );
}
