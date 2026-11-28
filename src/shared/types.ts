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

export type PlayerStatus = "idle" | "working" | "playing" | "paused" | "ended" | "error" | "off";

export type PlayerErrorKind = "cannotRead" | "noText" | "unknownLanguage" | "speechFailed";

export interface PlayerError {
  kind: PlayerErrorKind;
  /** Extra detail from Chrome, for example the TTS error message. */
  detail?: string;
}

/** The one player state. Owned by the service worker; the popup and badge only render it. */
export interface PlayerState {
  tabId: number | null;
  status: PlayerStatus;
  title: string;
  hostname: string;
  language: SupportedLanguage | null;
  languageChosenBy: "detected" | "site";
  /** 0..1, or null while unknown (working, or a voice that sends no word events). */
  progress: number | null;
  error?: PlayerError;
}

/** Popup → service worker, over the player port. Every command names the popup's tab. */
export type PlayerCommand =
  | { type: "getState"; tabId: number }
  | { type: "play"; tabId: number }
  | { type: "pause"; tabId: number }
  | { type: "stop"; tabId: number }
  | { type: "setLanguage"; tabId: number; language: SupportedLanguage | "auto" }
  | { type: "setMaster"; tabId: number; enabled: boolean };

/** Service worker → popup. */
export interface PlayerUpdate {
  type: "state";
  state: PlayerState;
}

export const PLAYER_PORT_NAME = "voice-player";
