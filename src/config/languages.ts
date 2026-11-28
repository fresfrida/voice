/** The one language list. Nothing else may list languages. Order = order in the player's list. */
export type SupportedLanguage = "en" | "zh" | "ms" | "ta" | "id";

/** Malay and Indonesian share most common words; they are told apart inside this family. */
export type LanguageFamily = "malay";

export interface LanguageInfo {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  /** How the language is named in the player's language list. */
  label: string;
  /** Badge text while speaking, in the language's own script. */
  badge: string;
  /** BCP 47 tag for chrome.tts. */
  ttsLang: string;
  /** Primary subtags of the page's `lang` attribute that mean this language. */
  htmlLangTags: string[];
  /** Very common words, used to tell Latin-script languages apart. Empty for non-Latin scripts. */
  commonWords: string[];
  /** Languages in one family share commonWords and are then told apart by distinguishingWords. */
  family?: LanguageFamily;
  distinguishingWords?: string[];
}

/** Shared by Malay and Indonesian: they count for the family, not for either language. */
const MALAY_FAMILY_WORDS = ["yang", "dan", "di", "ini", "itu", "untuk", "dengan", "dari", "tidak", "akan"];

export const LANGUAGES: Record<SupportedLanguage, LanguageInfo> = {
  en: {
    code: "en", nativeName: "English", englishName: "English", label: "English", badge: "EN", ttsLang: "en-US",
    htmlLangTags: ["en"],
    commonWords: ["the", "and", "of", "to", "is", "in", "that", "for", "with", "this"],
  },
  zh: {
    code: "zh", nativeName: "中文", englishName: "Chinese", label: "中文 · Chinese", badge: "中文", ttsLang: "zh-CN",
    htmlLangTags: ["zh"], commonWords: [],
  },
  ms: {
    code: "ms", nativeName: "Bahasa Melayu", englishName: "Malay", label: "Bahasa Melayu · Malay", badge: "MS", ttsLang: "ms-MY",
    htmlLangTags: ["ms", "zsm"],
    commonWords: MALAY_FAMILY_WORDS,
    family: "malay",
    distinguishingWords: ["kerana", "boleh", "sahaja", "bahawa", "selepas", "wang", "polis", "pejabat", "kerajaan", "ialah"],
  },
  ta: {
    code: "ta", nativeName: "தமிழ்", englishName: "Tamil", label: "தமிழ் · Tamil", badge: "TA", ttsLang: "ta-IN",
    htmlLangTags: ["ta"], commonWords: [],
  },
  id: {
    code: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian", label: "Bahasa Indonesia", badge: "ID", ttsLang: "id-ID",
    htmlLangTags: ["id", "in"],
    commonWords: MALAY_FAMILY_WORDS,
    family: "malay",
    distinguishingWords: ["karena", "bisa", "saja", "bahwa", "setelah", "uang", "polisi", "kantor", "pemerintah", "adalah"],
  },
};

/** When the Malay family's distinguishing words tie, read as this language (not sure). */
export const FAMILY_TIE_LANGUAGE: Record<LanguageFamily, SupportedLanguage> = { malay: "id" };
