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
  /** Primary subtags of the page's `lang` attribute that mean this language. */
  htmlLangTags: string[];
  /** Very common words, used to tell Latin-script languages apart. Empty for non-Latin scripts. */
  commonWords: string[];
}

export const LANGUAGES: Record<SupportedLanguage, LanguageInfo> = {
  zh: {
    code: "zh", nativeName: "中文", englishName: "Chinese", badge: "中文", ttsLang: "zh-CN",
    htmlLangTags: ["zh"], commonWords: [],
  },
  id: {
    code: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian", badge: "ID", ttsLang: "id-ID",
    htmlLangTags: ["id", "in"],
    commonWords: ["yang", "dan", "di", "ini", "itu", "untuk", "dengan", "dari", "tidak", "akan"],
  },
  en: {
    code: "en", nativeName: "English", englishName: "English", badge: "EN", ttsLang: "en-US",
    htmlLangTags: ["en"],
    commonWords: ["the", "and", "of", "to", "is", "in", "that", "for", "with", "this"],
  },
};
