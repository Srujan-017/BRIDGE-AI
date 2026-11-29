import { Copy, Printer, Save, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Analysis } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useSession } from "@/store/session";

import { db, withoutPictures } from "./db";
import { asText } from "./summary";

/** Keep (after asking), print, copy or share the explanation. */
export function SavePanel({ analysis }: { analysis: Analysis }) {
  const { t } = useTranslation();
  const { result, explanation, docLanguage, done, answers, savedId, setSavedId } = useSession();
  const [asking, setAsking] = useState(false);
  const [pictures, setPictures] = useState(false);
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const hasPictures = result?.pages.some((page) => page.preview) ?? false;

  useEffect(() => {
    if (asking) dialog.current?.showModal();
  }, [asking]);

  // Once saved, ticks and answers stay up to date without asking again
  useEffect(() => {
    if (savedId) void db.documents.update(savedId, { done, answers });
  }, [savedId, done, answers]);

  async function save() {
    if (!result || !explanation) return;
    const id = crypto.randomUUID();
    try {
      await db.documents.add({
        id,
        savedAt: Date.now(),
        title: explanation.analysis.documentType,
        withPictures: pictures,
        result: pictures ? result : withoutPictures(result),
        docLanguage,
        explanation,
        done,
        answers,
      });
      setSavedId(id);
      setMessage(t("save.saved"));
    } catch {
      setMessage(t("save.failed")); // storage blocked or full
    }
    dialog.current?.close();
  }

  const text = () => asText(analysis, t);

  return (
    <div className="flex flex-col gap-2 print:hidden">
      <div className="grid grid-cols-2 gap-2">
        <Button disabled={!!savedId} onClick={() => setAsking(true)}>
          <Save aria-hidden="true" />
          {t(savedId ? "save.done" : "save.button")}
        </Button>
        {/* The browser's own "Save as PDF" draws Kannada and Devanagari correctly */}
        <Button variant="outline" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          {t("save.print")}
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            void navigator.clipboard?.writeText(text()).then(() => setMessage(t("save.copied")))
          }
        >
          <Copy aria-hidden="true" />
          {t("save.copy")}
        </Button>
        {"share" in navigator && (
          <Button
            variant="outline"
            // Closing the share sheet without sharing rejects, which is not an error
            onClick={() => void navigator.share({ text: text() }).catch(() => {})}
          >
            <Share2 aria-hidden="true" />
            {t("save.share")}
          </Button>
        )}
      </div>
      <p role="status" className="empty:hidden">
        {message}
      </p>
      {savedId && (
        <Link to="/saved" className="flex min-h-11 items-center font-semibold text-blue-text">
          {t("save.view")}
        </Link>
      )}

      {asking && (
        <dialog
          ref={dialog}
          onClose={() => setAsking(false)}
          aria-labelledby="consent-title"
          className="m-auto w-[min(32rem,calc(100%-1rem))] rounded-2xl p-5 text-foreground backdrop:bg-ink/60"
        >
          <h2 id="consent-title" className="text-xl">
            {t("save.consentTitle")}
          </h2>
          <ul className="my-3 list-disc pl-5">
            <li>{t("save.what")}</li>
            <li>{t("save.where")}</li>
            <li>{t("save.howDelete")}</li>
          </ul>
          {hasPictures && (
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-navy"
                checked={pictures}
                onChange={(event) => setPictures(event.target.checked)}
              />
              {t("save.pictures")}
            </label>
          )}
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="outline" onClick={() => dialog.current?.close()}>
              {t("review.cancel")}
            </Button>
            <Button onClick={() => void save()}>{t("save.agree")}</Button>
          </div>
        </dialog>
      )}
    </div>
  );
}
