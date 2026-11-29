/** Read-aloud with the browser's own voices, one sentence at a time. */
import { create } from "zustand";

import type { Lang } from "@/api/types";
import { usePreferences } from "@/store/preferences";

const LOCALES: Record<Lang, string> = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" };
export const locale = (lang: Lang) => LOCALES[lang];
export const SPEEDS = [0.75, 1, 1.25];

/** Short pieces: some browsers silently cut off long utterances. */
export function toSentences(texts: string[]): string[] {
  return texts
    .flatMap((text) => text.split(/(?<=[.?!।॥])\s+|\n+/))
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

export const speechSupported = () => typeof window.speechSynthesis !== "undefined";

export function findVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const matches = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
  return matches.find((v) => v.lang.endsWith("IN")) ?? matches[0];
}

interface Speech {
  id: string | null; // which "Listen" button is playing
  sentences: string[];
  index: number;
  paused: boolean;
  play: (id: string, sentences: string[], lang: Lang) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  setRate: (rate: number) => void;
}

let session = 0; // stale callbacks from a stopped reading are ignored

export const useSpeech = create<Speech>()((set, get) => {
  let lang: Lang = "en";

  function say(run: number) {
    const { sentences, index } = get();
    const rate = usePreferences.getState().voiceSpeed;
    if (run !== session) return;
    if (index >= sentences.length) return set({ id: null, index: 0 });

    const utterance = new SpeechSynthesisUtterance(sentences[index]);
    utterance.lang = locale(lang);
    const voice = findVoice(lang);
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    const next = () => {
      if (run !== session) return;
      set({ index: index + 1 });
      say(run);
    };
    utterance.onend = next;
    utterance.onerror = next;
    window.speechSynthesis.speak(utterance);
  }

  function restart() {
    const run = ++session;
    window.speechSynthesis.cancel();
    say(run);
  }

  return {
    id: null,
    sentences: [],
    index: 0,
    paused: false,
    play: (id, sentences, language) => {
      lang = language;
      set({ id, sentences, index: 0, paused: false });
      restart();
    },
    // Real pause is unreliable on phones, so stop and later repeat the same sentence
    pause: () => {
      session++;
      window.speechSynthesis.cancel();
      set({ paused: true });
    },
    resume: () => {
      set({ paused: false });
      restart();
    },
    stop: () => {
      session++;
      if (speechSupported()) window.speechSynthesis.cancel();
      set({ id: null, index: 0, paused: false });
    },
    setRate: (rate) => {
      usePreferences.getState().set({ voiceSpeed: rate });
      if (get().id && !get().paused) restart();
    },
  };
});
