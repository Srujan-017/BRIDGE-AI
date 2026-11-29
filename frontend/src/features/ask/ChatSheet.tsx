import { Copy, Mic, Send, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { apiAsk, type ProblemCode, toProblem } from "@/api/client";
import type { Lang, Segment } from "@/api/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SendingNotice } from "@/components/SendingNotice";
import { Button } from "@/components/ui/button";
import { SourceChips } from "@/features/results/Sources";
import { ReadAloud } from "@/features/voice/ReadAloud";
import { usePreferences } from "@/store/preferences";
import { type ChatTurn, useSession } from "@/store/session";

import { useDictation } from "./useDictation";

const SUGGESTIONS = ["lastDate", "documents", "fee", "who"] as const;

/** Citation markers are shown as buttons below the answer, not inside the words. */
export const withoutMarkers = (text: string) =>
  text
    .replace(/\s*\[[^\][]*p\d+-[a-z]?\d+[^\][]*\]/g, "")
    // an unfinished marker at the end of a stream
    .replace(/\s*\[[^\]]*$/, "");

export function ChatSheet({
  segments,
  lang,
  onShow,
  onClose,
}: {
  segments: Segment[];
  lang: Lang;
  onShow: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { chat, addTurn, updateTurn } = useSession();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const latest = useRef<HTMLLIElement>(null);
  const dictation = useDictation(lang, setQuestion);

  useEffect(() => {
    dialog.current?.showModal();
    return () => controller.current?.abort();
  }, []);
  // Braces matter: newer browsers return a value here, which React would try to call
  useEffect(() => {
    latest.current?.scrollIntoView({ block: "nearest" });
  }, [chat.length]);

  async function ask(asked: string) {
    const trimmed = asked.trim().slice(0, 500);
    if (!trimmed || busy) return;
    const history = useSession
      .getState()
      .chat.filter((turn) => turn.answer?.foundInDocument)
      .slice(-6)
      .map((turn) => ({ question: turn.question, answer: turn.text.slice(0, 3000) }));
    const id = addTurn(trimmed, lang);
    setQuestion("");
    setBusy(true);
    controller.current = new AbortController();
    try {
      let text = "";
      const answer = await apiAsk(
        {
          segments,
          question: trimmed,
          lang,
          history,
          maskPersonal: usePreferences.getState().maskPersonal,
        },
        (piece) => updateTurn(id, { text: (text += piece) }),
        controller.current.signal,
      );
      updateTurn(id, { answer, text: answer.text });
    } catch (error) {
      const failed: ProblemCode = toProblem(error);
      if (!controller.current.signal.aborted) updateTurn(id, { error: failed });
    } finally {
      setBusy(false);
    }
  }

  function answerText(turn: ChatTurn) {
    return turn.answer && !turn.answer.foundInDocument
      ? t("ask.notFound")
      : withoutMarkers(turn.text);
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={t("ask.title")}
      className="mx-auto mt-auto mb-0 h-[90dvh] max-h-none w-full max-w-2xl rounded-t-2xl p-0 text-foreground backdrop:bg-ink/60 open:flex open:flex-col"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="text-xl">{t("ask.title")}</h2>
        <Button variant="outline" onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
          {t("results.close")}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {chat.length === 0 && (
          <div className="flex flex-col gap-2">
            <p>{t("ask.intro")}</p>
            {SUGGESTIONS.map((key) => (
              <Button
                key={key}
                variant="outline"
                className="justify-start text-left"
                onClick={() => void ask(t(`ask.suggest.${key}`))}
              >
                {t(`ask.suggest.${key}`)}
              </Button>
            ))}
          </div>
        )}

        <ul className="flex flex-col gap-4">
          {chat.map((turn, index) => (
            <li
              key={turn.id}
              ref={index === chat.length - 1 ? latest : undefined}
              className="flex flex-col gap-2"
            >
              <p className="self-end rounded-2xl bg-navy px-4 py-2 text-white">{turn.question}</p>
              {turn.error ? (
                <ErrorBanner code={turn.error} />
              ) : (
                <div className="flex flex-col gap-2 rounded-2xl bg-surface p-3">
                  <p lang={turn.answer?.foundInDocument === false ? undefined : turn.lang}>
                    {answerText(turn)}
                  </p>
                  {turn.answer && !turn.answer.verified && (
                    <p className="flex gap-2 rounded-xl bg-warn-bg p-2 text-sm text-warn">
                      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {t("ask.unchecked")}
                    </p>
                  )}
                  {turn.answer && (
                    <>
                      <SourceChips
                        sources={turn.answer.sources}
                        segments={segments}
                        onShow={onShow}
                      />
                      <div className="flex flex-wrap gap-2">
                        {turn.answer.foundInDocument && (
                          <ReadAloud id={turn.id} texts={[answerText(turn)]} lang={turn.lang} />
                        )}
                        <Button
                          variant="ghost"
                          onClick={() => void navigator.clipboard?.writeText(answerText(turn))}
                        >
                          <Copy aria-hidden="true" />
                          {t("ask.copy")}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        <SendingNotice show={busy} label={t("ask.thinking")} />
      </div>

      <form
        className="flex flex-col gap-1 border-t border-border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <div className="flex gap-2">
          <input
            aria-label={t("ask.label")}
            placeholder={t("ask.label")}
            value={question}
            maxLength={500}
            onChange={(event) => setQuestion(event.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-border px-3"
          />
          {dictation.supported && (
            <Button
              // Without this the mic is the form's default button, and Enter starts it
              type="button"
              variant={dictation.listening ? "default" : "outline"}
              className="min-w-11 px-0"
              aria-label={t("ask.speak")}
              aria-pressed={dictation.listening}
              onClick={dictation.listening ? dictation.stop : dictation.start}
            >
              <Mic aria-hidden="true" />
            </Button>
          )}
          <Button
            type="submit"
            className="min-w-11 px-0"
            aria-label={t("ask.send")}
            disabled={!question.trim() || busy}
          >
            <Send aria-hidden="true" />
          </Button>
        </div>
        {dictation.supported && <p className="text-sm">{t("ask.speakNote")}</p>}
      </form>
    </dialog>
  );
}
