import type { SupportedLanguage } from "../config/languages";

export interface StoredSettings {
  masterEnabled: boolean;
  languageBySite: Record<string, SupportedLanguage>;
  voiceByLanguage: Partial<Record<SupportedLanguage, string>>;
}

export const DEFAULT_SETTINGS: StoredSettings = {
  masterEnabled: true,
  languageBySite: {},
  voiceByLanguage: {},
};

/** What extraction returns from the tab. `text` is already capped at MAX_CHARS. */
export interface ExtractedPage {
  text: string;
  title: string;
  htmlLang: string;
  url: string;
  /** "visible": text a person sees on the live page; "readability": the fallback. */
  method: "visible" | "readability";
}

export interface DetectedLanguage {
  code: SupportedLanguage | "unsupported";
  /** False when the text gave only a weak signal; the best guess is still read (DECISIONS 9). */
  sure: boolean;
}
