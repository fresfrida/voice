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
