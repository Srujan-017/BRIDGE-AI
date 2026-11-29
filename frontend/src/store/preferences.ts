import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Lang } from "@/api/types";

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

interface Preferences {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

// A per-device convenience only; the app works the same if storage is blocked
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      lang: browserLanguage(),
      setLang: (lang) => set({ lang }),
    }),
    {
      name: "bridgeai.preferences",
      storage: createJSONStorage(() => localStorage),
      merge: (saved, current) => {
        const lang = (saved as Partial<Preferences> | undefined)?.lang;
        return isLang(lang) ? { ...current, lang } : current;
      },
    },
  ),
);
