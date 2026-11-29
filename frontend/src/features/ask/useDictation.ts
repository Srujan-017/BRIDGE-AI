/** Speak a question instead of typing it, where the browser can do that. */
import { useEffect, useRef, useState } from "react";

import type { Lang } from "@/api/types";
import { locale } from "@/features/voice/speech";

interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
  abort: () => void;
}

type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
  const w = window as unknown as Record<string, RecognitionClass | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function useDictation(lang: Lang, onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const current = useRef<Recognition | null>(null);
  const supported = !!recognitionClass();

  useEffect(() => () => current.current?.abort(), []);

  function start() {
    const Class = recognitionClass();
    if (!Class) return;
    const recognition = new Class();
    recognition.lang = locale(lang);
    recognition.interimResults = false;
    recognition.onresult = (event) => onText(event.results[0][0].transcript);
    recognition.onend = recognition.onerror = () => setListening(false);
    current.current = recognition;
    setListening(true);
    recognition.start();
  }

  return { supported, listening, start, stop: () => current.current?.abort() };
}
