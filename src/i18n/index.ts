import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import bn from "@/locales/bn/translation.json";
import en from "@/locales/en/translation.json";

const STORAGE_KEY = "kis-lang";

function getInitialLanguage(): string {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "bn" || stored === "en") return stored;
  return "bn";
}

function updateDocumentLanguage(lang: string) {
  document.documentElement.lang = lang;
}

i18n.use(initReactI18next).init({
  resources: {
    bn: { translation: bn },
    en: { translation: en },
  },
  lng: getInitialLanguage(),
  fallbackLng: "bn",
  interpolation: { escapeValue: false },
});

updateDocumentLanguage(i18n.language);

i18n.on("languageChanged", (lang) => {
  localStorage.setItem(STORAGE_KEY, lang);
  updateDocumentLanguage(lang);
});

export default i18n;
