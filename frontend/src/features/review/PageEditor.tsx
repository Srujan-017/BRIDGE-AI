import { Camera, ImageIcon, SpellCheck, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { toProblem } from "@/api/client";
import type { ExtractedPage, UncertainWord } from "@/api/types";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Button } from "@/components/ui/button";
import { prepareImage } from "@/features/capture/prepareImage";
import { ReadingNotice } from "@/features/capture/ReadingNotice";
import { readFiles } from "@/features/capture/useExtract";
import { cn } from "@/lib/utils";
import { useSession } from "@/store/session";

// The same box for the text and the marks behind it, so they line up exactly
const BOX = "col-start-1 row-start-1 min-h-32 rounded-xl border-2 p-3 break-words";

function Marks({ text, words }: { text: string; words: UncertainWord[] }) {
  const parts = [];
  let from = 0;
  for (const word of words) {
    parts.push(text.slice(from, word.start));
    parts.push(
      <mark
        key={word.start}
        className="bg-warn-bg text-transparent underline decoration-warn decoration-2 underline-offset-4"
      >
        {text.slice(word.start, word.end)}
      </mark>,
    );
    from = word.end;
  }
  // The final space keeps a trailing empty line as tall as it is in the textarea
  return (
    <div aria-hidden="true" className={cn(BOX, "border-transparent whitespace-pre-wrap text-transparent")}>
      {parts}
      {text.slice(from)}{" "}
    </div>
  );
}

export function PageEditor({
  page,
  lang,
  canRetake,
}: {
  page: ExtractedPage;
  lang: string | undefined;
  canRetake: boolean;
}) {
  const { t } = useTranslation();
  const { setPageText, replacePage, docLanguage } = useSession();
  const [showPicture, setShowPicture] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const nextWord = useRef(0);
  const id = `page-${page.number}`;
  const words = page.uncertainWords;

  function selectNextWord() {
    const word = words[nextWord.current % words.length];
    nextWord.current += 1;
    textarea.current?.focus();
    textarea.current?.setSelectionRange(word.start, word.end);
  }

  async function retake(file: File) {
    setRetaking(true);
    setError(null);
    try {
      const result = await readFiles([await prepareImage(file)], docLanguage);
      replacePage(page.number, result.pages[0]);
      nextWord.current = 0;
    } catch (problem) {
      setError(problem);
    } finally {
      setRetaking(false);
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold text-navy">
        {t("review.pageLabel", { number: page.number })}
      </label>

      {page.warnings.map((warning) => (
        <p key={warning.code} className="flex gap-2 rounded-2xl bg-warn-bg p-3 text-warn">
          <TriangleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
          {t(`warnings.${warning.code}`, { defaultValue: warning.message })}
        </p>
      ))}

      <div className={cn("grid gap-3", page.preview && "md:grid-cols-2")}>
        {page.preview && (
          <div className="flex flex-col gap-2">
            <Button
              variant="outline"
              className="md:hidden"
              aria-expanded={showPicture}
              onClick={() => setShowPicture(!showPicture)}
            >
              <ImageIcon aria-hidden="true" />
              {t(showPicture ? "review.hidePicture" : "review.showPicture")}
            </Button>
            <img
              src={page.preview}
              alt={t("review.pictureAlt", { number: page.number })}
              className={cn("w-full rounded-xl border border-border", !showPicture && "hidden md:block")}
            />
          </div>
        )}

        <div lang={lang} className="grid content-start">
          <Marks text={page.text} words={words} />
          <textarea
            id={id}
            ref={textarea}
            lang={lang}
            value={page.text}
            onChange={(event) => setPageText(page.number, event.target.value)}
            rows={1}
            // The placeholder is in the interface language, not the document's
            placeholder={t("review.typeHere")}
            className={cn(BOX, "resize-none overflow-hidden border-border bg-transparent")}
          />
        </div>
      </div>

      {words.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">{t("review.uncertain", { count: words.length })}</p>
          <Button variant="outline" onClick={selectNextWord}>
            <SpellCheck aria-hidden="true" />
            {t("review.nextWord")}
          </Button>
        </div>
      )}

      {canRetake && (
        <>
          <Button variant="outline" disabled={retaking} onClick={() => input.current?.click()}>
            <Camera aria-hidden="true" />
            {t("review.rescan")}
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void retake(file);
            }}
          />
        </>
      )}
      <ReadingNotice pending={retaking} progress={null} />
      {error !== null && <ErrorBanner code={toProblem(error)} />}
    </section>
  );
}
