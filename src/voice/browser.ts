// Free dev voice over chrome.tts. Produces sound; no network.
import { LANGUAGES, type SupportedLanguage } from "../config/languages";

export interface SpeakEvents {
  onStart(): void;
  onEnd(): void;
  onError(message: string): void;
}

export function speak(text: string, lang: SupportedLanguage, events: SpeakEvents): void {
  chrome.tts.speak(text, {
    lang: LANGUAGES[lang].ttsLang,
    onEvent: (event) => {
      if (event.type === "start") events.onStart();
      else if (event.type === "end") events.onEnd();
      else if (event.type === "error") events.onError(event.errorMessage ?? "speech failed");
      else if (event.type === "interrupted" || event.type === "cancelled") events.onEnd();
    },
  }, () => {
    const err = chrome.runtime.lastError;
    if (err) events.onError(err.message ?? "speech failed");
  });
}

export function stop(): void {
  chrome.tts.stop();
}
