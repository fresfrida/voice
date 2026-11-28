// The one interface every voice provider implements. The orchestrator only talks to this.
import type { SupportedLanguage } from "../config/languages";
import type { VoiceEntry } from "../config/voices";

export interface SpeakEvents {
  /** Audio started (or started again after a resume). */
  onStart(): void;
  /** How far the voice has got, as a character index into the text passed to speak(). */
  onProgress(charIndex: number): void;
  onEnd(): void;
  /** Speech was cut off by something else (another extension, the system). */
  onInterrupted(): void;
  onError(message: string): void;
}

export interface VoiceProvider {
  speak(text: string, lang: SupportedLanguage, voice: VoiceEntry, events: SpeakEvents): void;
  pause(): void;
  /** Resumes the paused utterance. False if it can't (the caller then speaks again from the sentence). */
  resume(): Promise<boolean>;
  stop(): void;
}
