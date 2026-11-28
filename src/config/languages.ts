/** The one language list. Nothing else may list languages. */
export type SupportedLanguage = "zh" | "id" | "en";

export interface LanguageInfo {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  /** Badge text while speaking, in the language's own script. */
  badge: string;
  /** BCP 47 tag for chrome.tts. */
  ttsLang: string;
}

export const LANGUAGES: Record<SupportedLanguage, LanguageInfo> = {
  zh: { code: "zh", nativeName: "中文", englishName: "Chinese", badge: "中文", ttsLang: "zh-CN" },
  id: { code: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian", badge: "ID", ttsLang: "id-ID" },
  en: { code: "en", nativeName: "English", englishName: "English", badge: "EN", ttsLang: "en-US" },
};
