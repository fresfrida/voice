/** Which voice speaks: "browser" is the free chrome.tts dev voice; "elevenlabs" costs characters. */
export const VOICE_PROVIDER: "browser" | "elevenlabs" = "browser";

export const MODEL_ID = "eleven_multilingual_v2";
export const OUTPUT_FORMAT = "mp3_44100_128";
export const MAX_CHARS = 1500;

/**
 * How Pause works with the browser voice. "native": chrome.tts.pause()/resume().
 * "restart": stop, then on Play speak again from the start of the sentence that was playing.
 * "restart" is also used automatically when the service worker restarted while paused.
 */
export const PAUSE_METHOD: "native" | "restart" = "native";
