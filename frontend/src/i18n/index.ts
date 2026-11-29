import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { usePreferences } from "@/store/preferences";

import en from "./en.json";
import hi from "./hi.json";
import kn from "./kn.json";

export const resources = {
  en: { translation: en },
  kn: { translation: kn },
  hi: { translation: hi },
} as const;

void i18n.use(initReactI18next).init({
  resources,
  lng: usePreferences.getState().lang,
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React already escapes
});

// Screen readers, fonts and speech all depend on the lang attribute
function applyLanguage(lang: string) {
  document.documentElement.lang = lang;
}

// Text size and contrast are set on the page itself, so every screen follows
function applyDisplay({ textScale, highContrast }: { textScale: number; highContrast: boolean }) {
  document.documentElement.style.fontSize = `${112.5 * textScale}%`;
  document.documentElement.classList.toggle("contrast", highContrast);
}

applyLanguage(usePreferences.getState().lang);
applyDisplay(usePreferences.getState());
usePreferences.subscribe((state) => {
  if (state.lang !== i18n.language) void i18n.changeLanguage(state.lang);
  applyLanguage(state.lang);
  applyDisplay(state);
});

export default i18n;
