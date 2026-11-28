// Free dev voice over chrome.tts. Produces sound; no network.
import { LANGUAGES, type SupportedLanguage } from "../config/languages";

export interface SpeakEvents {
  onStart(): void;
  /** charIndex is relative to the text passed to speak(). */
  onWord(charIndex: number): void;
  onEnd(): void;
  /** Speech was cut off by something else (another extension, the system). */
  onInterrupted(): void;
  onError(message: string): void;
}

export function speak(text: string, lang: SupportedLanguage, events: SpeakEvents): void {
  chrome.tts.speak(text, {
    lang: LANGUAGES[lang].ttsLang,
    onEvent: (event) => {
      switch (event.type) {
        case "start":
          return events.onStart();
        case "word":
          return events.onWord(event.charIndex ?? 0);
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
}

export function stop(): void {
  chrome.tts.stop();
}

export function pause(): void {
  chrome.tts.pause();
}

export function resume(): void {
  chrome.tts.resume();
}
