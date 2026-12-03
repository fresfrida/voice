import type { SupportedLanguage } from "../config/languages";
import { DEFAULT_SPEED, type Speed } from "../config/constants";
import { DEFAULT_VOICE_KEY } from "../config/voices";

export interface StoredSettings {
  masterEnabled: boolean;
  languageBySite: Record<string, SupportedLanguage>;
  /** Key of the chosen voice in src/config/voices.ts (applies to every language). */
  voiceId: string;
  /** Playback speed for every voice and page. */
  speed: Speed;
}

export const DEFAULT_SETTINGS: StoredSettings = {
  masterEnabled: true,
  languageBySite: {},
  voiceId: DEFAULT_VOICE_KEY,
  speed: DEFAULT_SPEED,
};

/** What extraction returns from the tab. `text` stops at the MAX_READ_CHARS safety ceiling (ending at a sentence). */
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

export type PlayerErrorKind = "cannotRead" | "noText" | "unknownLanguage" | "noFreeVoice" | "speechFailed";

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
  /** The chosen voice's key (src/config/voices.ts); filled in from settings for the popup. */
  voiceKey: string;
  /** The chosen speed; filled in from settings for the popup. */
  speed: Speed;
  /** A voice the user just picked that is not heard yet: the old voice keeps reading until it is ready. */
  pendingVoice?: string;
  /** A recoverable problem shown in the status line while reading goes on (the switch timed out or failed). */
  notice?: "switchFailed";
  error?: PlayerError;
}

/** Popup → service worker, over the player port. Every command names the popup's tab. */
export type PlayerCommand =
  | { type: "getState"; tabId: number }
  | { type: "play"; tabId: number }
  | { type: "pause"; tabId: number }
  | { type: "stop"; tabId: number }
  | { type: "setLanguage"; tabId: number; language: SupportedLanguage | "auto" }
  | { type: "setMaster"; tabId: number; enabled: boolean }
  | { type: "setVoice"; tabId: number; voiceKey: string }
  | { type: "setSpeed"; tabId: number; speed: Speed }
  | { type: "prefetchVoice"; tabId: number; voiceKey: string };

/** Service worker → popup. */
export interface PlayerUpdate {
  type: "state";
  state: PlayerState;
}

export const PLAYER_PORT_NAME = "voice-player";
/** The popup player page, as in the manifest's `default_popup`. */
export const POPUP_PATH = "popup/popup.html";
