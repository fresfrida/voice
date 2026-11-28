/** Which voice speaks: "browser" is the free chrome.tts dev voice; "inworld" costs characters. */
export const VOICE_PROVIDER: "browser" | "inworld" = "inworld";

/** Inworld text-to-speech (one request returns the whole MP3 plus word timestamps). */
export const INWORLD_TTS_URL = "https://api.inworld.ai/tts/v1/voice";
export const INWORLD_MODEL_ID = "inworld-tts-2";
export const INWORLD_AUDIO_ENCODING = "MP3";
/** 64 kbps keeps payloads small; plenty for speech. */
export const INWORLD_BIT_RATE = 64000;

/** Inworld allows 2,000 characters per request; reads are capped below that. */
export const MAX_CHARS = 1500;

/**
 * How Pause works. "native": chrome.tts.pause()/resume().
 * "restart": stop, then on Play speak again from the start of the sentence that was playing.
 * "restart" is also used automatically when the service worker restarted while paused.
 */
export const PAUSE_METHOD: "native" | "restart" = "native";

/** Playback speeds offered in the player (Owner's list). Inworld plays them via playbackRate. */
export const SPEEDS = [0.5, 0.75, 1, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];
export const DEFAULT_SPEED: Speed = 1;
