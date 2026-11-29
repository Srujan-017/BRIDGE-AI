import { MessageSquareWarning } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";

import { apiPost, toProblem, type ProblemCode } from "@/api/client";
import { usePreferences } from "@/store/preferences";

import { ErrorBanner } from "./ErrorBanner";
import { Button } from "./ui/button";

const STEPS: Record<string, string> = {
  upload: "capture",
  scan: "capture",
  paste: "capture",
  review: "review",
  results: "results",
};

/** "Report a problem": a rating and a few words, never the document. */
export function FeedbackButton() {
  const { t } = useTranslation();
  const lang = usePreferences((s) => s.lang);
  const step = STEPS[useLocation().pathname.split("/")[1]] ?? "other";
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ProblemCode | null>(null);
  const [sending, setSending] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  async function send() {
    setSending(true);
    setError(null);
    try {
      await apiPost("/api/feedback", { rating, comment, step, lang });
      setSent(true);
      setRating(0);
      setComment("");
    } catch (problem) {
      setError(toProblem(problem));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setSent(false);
          setError(null);
          setOpen(true);
        }}
      >
        <MessageSquareWarning aria-hidden="true" />
        {t("feedback.button")}
      </Button>

      {open && (
        <dialog
          ref={dialog}
          onClose={() => setOpen(false)}
          aria-labelledby="feedback-title"
          className="m-auto w-[min(32rem,calc(100%-1rem))] rounded-2xl p-5 text-foreground backdrop:bg-ink/60"
        >
          <h2 id="feedback-title" className="text-xl">
            {t("feedback.button")}
          </h2>
          {sent ? (
            <p role="status" className="my-3">
              {t("feedback.thanks")}
            </p>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <fieldset>
                <legend className="font-semibold text-navy">{t("feedback.rating")}</legend>
                <div className="flex gap-3">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex min-h-11 items-center gap-1">
                      <input
                        type="radio"
                        name="rating"
                        className="size-5 accent-navy"
                        checked={rating === value}
                        onChange={() => setRating(value)}
                      />
                      {value}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex flex-col gap-1">
                {t("feedback.comment")}
                <textarea
                  value={comment}
                  maxLength={500}
                  rows={4}
                  onChange={(event) => setComment(event.target.value)}
                  className="rounded-xl border-2 border-border p-2"
                />
              </label>
              <p className="text-sm">{t("feedback.privacy")}</p>
              {error && <ErrorBanner code={error} />}
              <Button type="submit" disabled={!rating || sending}>
                {t("ask.send")}
              </Button>
            </form>
          )}
          <Button variant="ghost" className="mt-2 w-full" onClick={() => dialog.current?.close()}>
            {t("results.close")}
          </Button>
        </dialog>
      )}
    </>
  );
}
