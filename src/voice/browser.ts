// The computer's own voice over chrome.tts: free, no Inworld call. Used by the Standard voice.
// Only voices on this computer are used (remote: false): an online voice (Chrome's "Google …"
// voices) would send the page text off the machine, so it never speaks the free voice.
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import type { VoiceEntry } from "../config/voices";
import type { SpeakEvents, VoiceProvider } from "./provider";

/** Bumped by stop(), so a speak still looking up its voice never starts after a stop. */
let speakToken = 0;

export const browserProvider: VoiceProvider = {
  /** True if a voice on this computer matches the language (zh-CN → any local "zh" voice). */
  async hasVoiceFor(lang) {
    return (await localVoiceFor(lang)) !== null;
  },
  speak(text, lang, voice, speed, events) {
    const token = ++speakToken;
    void localVoiceFor(lang).then((voiceName) => {
      if (token !== speakToken) return; // stopped while looking up the voice
      if (voiceName === null) return events.onError("no voice on this computer for this language");
      speakWith(voiceName, text, lang, voice.browser, speed, events);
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
    speakToken++;
    chrome.tts.stop();
  },
  async stopLeftover() {
    browserProvider.stop(); // chrome.tts outlives the worker; its old utterance has no listener any more
  },
};

/**
 * The local voice that speaks `lang`, the same way every time: the first local voice (in
 * Chrome's order, which lists the system default first) whose language is exactly the
 * language's ttsLang (zh-CN), else the first whose primary subtag matches (zh-TW). Null if none.
 */
async function localVoiceFor(lang: SupportedLanguage): Promise<string | null> {
  const wanted = normalize(LANGUAGES[lang].ttsLang);
  const local = (await chrome.tts.getVoices()).filter((voice) => voice.remote !== true && voice.voiceName && voice.lang);
  const exact = local.find((voice) => normalize(voice.lang!) === wanted);
  const sameLanguage = local.find((voice) => primarySubtag(voice.lang!) === primarySubtag(wanted));
  return (exact ?? sameLanguage)?.voiceName ?? null;
}

/** Speaks with exactly this voice, so Chrome can't fall back to another (possibly online) one. */
function speakWith(voiceName: string, text: string, lang: SupportedLanguage, preset: VoiceEntry["browser"], speed: number, events: SpeakEvents): void {
  chrome.tts.speak(text, {
    voiceName,
    lang: LANGUAGES[lang].ttsLang,
    pitch: preset.pitch,
    // chrome.tts accepts 0.1 to 10.
    rate: Math.min(10, Math.max(0.1, preset.rate * speed)),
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
}

/** "zh_CN" → "zh-cn", so Chrome's and the config's spellings compare equal. */
function normalize(tag: string): string {
  return tag.replace(/_/g, "-").toLowerCase();
}

function primarySubtag(tag: string): string {
  return tag.split(/[-_]/)[0].toLowerCase();
}
