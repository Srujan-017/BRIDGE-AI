import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Lang, ReadingLevel } from "@/api/types";

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "hi", label: "हिंदी" },
];

export function isLang(value: unknown): value is Lang {
  return LANGUAGES.some((language) => language.code === value);
}

function browserLanguage(): Lang {
  const code = navigator.language?.slice(0, 2);
  return isLang(code) ? code : "en";
}

export const TEXT_SCALES = [1, 1.15, 1.3];

interface Settings {
  textScale: number;
  highContrast: boolean;
  readingLevel: ReadingLevel;
  voiceSpeed: number;
  maskPersonal: boolean; // hide personal numbers from the AI
  keepDays: number; // saved explanations are deleted after this; 0 keeps them
  demoMode: boolean; // recorded replies for the samples
}

const DEFAULTS: Settings = {
  textScale: 1,
  highContrast: false,
  readingLevel: "simple",
  voiceSpeed: 1,
  maskPersonal: true,
  keepDays: 0,
  demoMode: false,
};

interface Preferences extends Settings {
  lang: Lang;
  setLang: (lang: Lang) => void;
  set: (change: Partial<Settings>) => void;
  restoreDefaults: () => void;
}

// A per-device convenience only; the app works the same if storage is blocked
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      lang: browserLanguage(),
      setLang: (lang) => set({ lang }),
      set: (change) => set(change),
      restoreDefaults: () => set(DEFAULTS),
    }),
    {
      name: "bridgeai.preferences",
      storage: createJSONStorage(() => localStorage),
      // Only values of the expected kind are taken from storage
      merge: (saved, current) => {
        const stored = (saved ?? {}) as Record<string, unknown>;
        const merged = { ...current };
        for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
          if (typeof stored[key] === typeof DEFAULTS[key]) {
            Object.assign(merged, { [key]: stored[key] });
          }
        }
        return isLang(stored.lang) ? { ...merged, lang: stored.lang } : merged;
      },
    },
  ),
);
