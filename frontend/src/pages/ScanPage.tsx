import { ArrowLeft, ArrowRight, Camera, ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { toProblem } from "@/api/client";
import { useLimits } from "@/api/health";
import type { Lang } from "@/api/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { DocumentLanguage } from "@/features/capture/DocumentLanguage";
import { selectionProblem } from "@/features/capture/fileRules";
import { prepareImage } from "@/features/capture/prepareImage";
import { ReadingNotice } from "@/features/capture/ReadingNotice";
import { useCamera } from "@/features/capture/useCamera";
import { useExtract } from "@/features/capture/useExtract";

interface ScannedPage {
  id: number;
  file: File;
  url: string; // preview only, held in memory
}

export function ScanPage() {
  const { t } = useTranslation();
  const limits = useLimits();
  const {
    videoRef,
    state: cameraState,
    problem: cameraProblem,
    supported,
    start,
    stop,
    capture,
  } = useCamera();
  const extract = useExtract("scan");
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [retaking, setRetaking] = useState<number | null>(null);
  const [docLanguage, setDocLanguage] = useState<Lang | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const nextId = useRef(0);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const retakeNumber = pages.findIndex((page) => page.id === retaking) + 1;
  const full = pages.length >= limits.maxFiles && retakeNumber === 0;
  const tooMuch = selectionProblem(
    pages.map((page) => page.file),
    limits,
  );

  function preview(file: File): ScannedPage {
    const url = URL.createObjectURL(file);
    urls.current.add(url);
    return { id: nextId.current++, file, url };
  }

  function discard(page: ScannedPage) {
    URL.revokeObjectURL(page.url);
    urls.current.delete(page.url);
  }

  function add(file: File) {
    extract.reset();
    const added = preview(file);
    const replaced = pages.find((page) => page.id === retaking);
    if (replaced) discard(replaced);
    setPages((current) =>
      replaced
        ? current.map((page) => (page.id === replaced.id ? added : page))
        : [...current, added],
    );
    setRetaking(null);
  }

  async function takeFrame() {
    const file = await capture(`page-${nextId.current + 1}.jpg`);
    if (file) add(file);
  }

  function remove(page: ScannedPage) {
    extract.reset();
    discard(page);
    if (retaking === page.id) setRetaking(null);
    setPages((current) => current.filter((other) => other.id !== page.id));
  }

  function move(index: number, by: -1 | 1) {
    extract.reset();
    setPages((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function submit() {
    stop();
    // Name files by their final order
    const files = pages.map(({ file }, index) => {
      const extension = file.name.split(".").pop() ?? "jpg";
      return new File([file], `page-${index + 1}.${extension}`, { type: file.type });
    });
    extract.submit({ files, docLanguage });
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("scan.title")}>{t("scan.tips")}</PageHeader>

      {cameraState !== "off" && (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          aria-label={t("scan.viewfinder")}
          className="max-h-[60dvh] w-full rounded-2xl bg-ink object-contain"
        />
      )}

      {retakeNumber > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sky p-3">
          <p className="font-semibold text-navy">{t("scan.retaking", { number: retakeNumber })}</p>
          <Button variant="outline" onClick={() => setRetaking(null)}>
            {t("scan.cancelRetake")}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {supported && cameraState === "off" && (
          <Button onClick={() => void start()}>
            <Camera aria-hidden="true" />
            {t("scan.openCamera")}
          </Button>
        )}
        {cameraState !== "off" && (
          <>
            <Button disabled={cameraState !== "on" || full} onClick={() => void takeFrame()}>
              <Camera aria-hidden="true" />
              {t("scan.capture")}
            </Button>
            <Button variant="outline" onClick={stop}>
              {t("scan.closeCamera")}
            </Button>
          </>
        )}
        {/* Opens the phone's own camera app; works where the viewfinder cannot */}
        <Button
          variant={supported ? "outline" : "default"}
          disabled={full}
          onClick={() => photoInput.current?.click()}
        >
          <ImagePlus aria-hidden="true" />
          {t("scan.choosePhoto")}
        </Button>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          capture="environment"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void prepareImage(file).then(add);
          }}
        />
      </div>

      {cameraProblem && (
        <p role="alert" className="rounded-2xl bg-warn-bg p-3 text-warn">
          {t(`scan.camera.${cameraProblem}`)}
        </p>
      )}

      <p role="status" className="text-sm">
        {t("scan.added", { count: pages.length, max: limits.maxFiles })}
      </p>

      {pages.length > 0 && (
        <ol aria-label={t("scan.pages")} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {pages.map((page, index) => {
            const number = index + 1;
            // Icon-only buttons, each with a spoken name
            const button = (label: string) => ({
              variant: "ghost" as const,
              className: "px-0",
              "aria-label": t(`scan.${label}`, { number }),
              title: t(`scan.${label}`, { number }),
            });
            return (
              <li key={page.id} className="rounded-xl border border-border bg-surface p-2">
                <img
                  src={page.url}
                  alt={t("scan.page", { number })}
                  className="h-40 w-full rounded-lg bg-background object-contain"
                />
                <p className="text-center text-sm font-semibold text-navy">
                  {t("scan.page", { number })}
                </p>
                {/* Two per row on phones, so each button stays wide enough to tap */}
                <div className="grid grid-cols-2 sm:grid-cols-4">
                  <Button
                    {...button("moveEarlier")}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowLeft aria-hidden="true" />
                  </Button>
                  <Button
                    {...button("moveLater")}
                    disabled={number === pages.length}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowRight aria-hidden="true" />
                  </Button>
                  <Button {...button("retake")} onClick={() => setRetaking(page.id)}>
                    <RotateCcw aria-hidden="true" />
                  </Button>
                  <Button {...button("delete")} onClick={() => remove(page)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <DocumentLanguage value={docLanguage} onChange={setDocLanguage} />
      <ReadingNotice pending={extract.isPending} progress={extract.progress} />
      {tooMuch && <ErrorBanner code={tooMuch} />}
      {extract.error && <ErrorBanner code={toProblem(extract.error)} />}

      <Button disabled={pages.length === 0 || !!tooMuch || extract.isPending} onClick={submit}>
        {t("scan.done")}
      </Button>
    </div>
  );
}
