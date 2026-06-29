import { useTranslation } from "react-i18next";

export default function LanguageToggle() {
  const { i18n } = useTranslation();
  const current = i18n.language.startsWith("en") ? "en" : "bn";

  return (
    <div className="flex items-center rounded-full border border-gray-200 bg-white p-0.5 shadow-sm">
      {(["bn", "en"] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => i18n.changeLanguage(lang)}
          className={`px-2.5 md:px-3 py-1 rounded-full text-[10px] md:text-xs font-bold transition-colors ${
            current === lang
              ? "bg-ten-red text-white shadow-sm"
              : "text-gray-500 hover:text-ten-ink"
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
