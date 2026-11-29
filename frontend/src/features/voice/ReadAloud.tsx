import { Pause, Play, Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { Lang } from "@/api/types";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/store/preferences";

import { findVoice, SPEEDS, speechSupported, toSentences, useSpeech } from "./speech";

/** Is there a voice for this language? Browsers load their voice list late. */
function useVoice(lang: Lang) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!speechSupported()) return;
    const changed = () => refresh((n) => n + 1);
    window.speechSynthesis.addEventListener?.("voiceschanged", changed);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", changed);
  }, []);

  if (!speechSupported()) return false;
  // An empty list means "not loaded yet", so do not claim the voice is missing
  return window.speechSynthesis.getVoices().length === 0 || !!findVoice(lang);
}

export function ReadAloud({ id, texts, lang }: { id: string; texts: string[]; lang: Lang }) {
  const { t } = useTranslation();
  const speech = useSpeech();
  const available = useVoice(lang);
  const rate = usePreferences((s) => s.voiceSpeed);
  const active = speech.id === `${id}-${lang}`;
  const stop = speech.stop;

  // Never keep talking after the screen or language has gone
  useEffect(
    () => () => {
      if (useSpeech.getState().id === `${id}-${lang}`) stop();
    },
    [id, lang, stop],
  );

  if (!available) {
    return <p className="text-sm">{t(`voice.none_${lang}`)}</p>;
  }

  if (!active) {
    return (
      <Button
        variant="outline"
        className="self-start"
        onClick={() => speech.play(`${id}-${lang}`, toSentences(texts), lang)}
      >
        <Volume2 aria-hidden="true" />
        {t("voice.listen")}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border-2 border-navy bg-background p-3">
      <p lang={lang} className="rounded-lg bg-sky p-2 text-navy">
        {speech.sentences[speech.index]}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={speech.paused ? speech.resume : speech.pause}>
          {speech.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {t(speech.paused ? "voice.resume" : "voice.pause")}
        </Button>
        <Button variant="outline" onClick={speech.stop}>
          <Square aria-hidden="true" />
          {t("voice.stop")}
        </Button>
        <label className="flex items-center gap-2 text-sm">
          {t("voice.speed")}
          <select
            value={rate}
            onChange={(event) => speech.setRate(Number(event.target.value))}
            className="min-h-11 rounded-xl border-2 border-border bg-background px-2"
          >
            {SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
