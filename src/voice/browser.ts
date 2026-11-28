// Free dev voice over chrome.tts. Produces sound; no network.
import { LANGUAGES } from "../config/languages";
import type { VoiceProvider } from "./provider";

export const browserProvider: VoiceProvider = {
  speak(text, lang, voice, events) {
    chrome.tts.speak(text, {
      lang: LANGUAGES[lang].ttsLang,
      pitch: voice.browser.pitch,
      rate: voice.browser.rate,
      onEvent: (event) => {
        switch (event.type) {
          case "start":
            return events.onStart();
          case "word":
            return events.onProgress(event.charIndex ?? 0);
          case "end":
            return events.onEnd();
          case "interrupted":
          case "cancelled":
            return events.onInterrupted();
          case "error":
            return events.onError(event.errorMessage ?? "speech failed");
        }
      },
    }, () => {
      const err = chrome.runtime.lastError;
      if (err) events.onError(err.message ?? "speech failed");
    });
  },
  pause() {
    chrome.tts.pause();
  },
  async resume() {
    chrome.tts.resume();
    return true;
  },
  stop() {
    chrome.tts.stop();
  },
};
