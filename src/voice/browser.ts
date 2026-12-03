// The computer's own voice over chrome.tts: free, no Inworld call. Used by the Standard voice.
import { LANGUAGES } from "../config/languages";
import type { VoiceProvider } from "./provider";

export const browserProvider: VoiceProvider = {
  /** True if an installed voice matches the language's primary subtag (zh-CN → any "zh" voice). */
  async hasVoiceFor(lang) {
    const primary = primarySubtag(LANGUAGES[lang].ttsLang);
    const voices = await chrome.tts.getVoices();
    return voices.some((voice) => voice.lang !== undefined && primarySubtag(voice.lang) === primary);
  },
  speak(text, lang, voice, speed, events) {
    chrome.tts.speak(text, {
      lang: LANGUAGES[lang].ttsLang,
      pitch: voice.browser.pitch,
      // chrome.tts accepts 0.1 to 10.
      rate: Math.min(10, Math.max(0.1, voice.browser.rate * speed)),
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
  setSpeed() {
    return false; // chrome.tts can't change rate mid-utterance
  },
  switchVoice() {
    return false; // chrome.tts can't change voice mid-utterance
  },
  prefetch() {
    // Nothing to prefetch: the computer's voice is local.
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

function primarySubtag(tag: string): string {
  return tag.split(/[-_]/)[0].toLowerCase();
}
