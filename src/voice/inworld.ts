// Inworld text-to-speech. The only file that knows Inworld. One request returns the whole MP3
// (base64 `audioContent`) and word timestamps; an offscreen document plays it.
import {
  type Speed,
  INWORLD_AUDIO_ENCODING,
  INWORLD_BIT_RATE,
  INWORLD_MODEL_ID,
  INWORLD_TTS_URL,
} from "../config/constants";
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import type { VoiceEntry } from "../config/voices";
import type { OffscreenCommand, OffscreenEffect, OffscreenEvent, OffscreenReply } from "../shared/offscreen-messages";
import type { SpeakEvents, VoiceProvider } from "./provider";

const OFFSCREEN_PATH = "offscreen/offscreen.html";

interface InworldResponse {
  audioContent?: string;
  usage?: { processedCharactersCount?: number };
  timestampInfo?: { wordAlignment?: { words?: string[]; wordStartTimeSeconds?: number[] } };
  message?: string;
}

/** What is loaded in the player: kept here so a pause can survive the offscreen document closing. */
interface Playback {
  id: number;
  audio: string;
  textLength: number;
  /** Character offset in the text where each timed word starts, with its start time. */
  wordChars: number[];
  wordTimes: number[];
  events: SpeakEvents;
  lastTime: number;
  duration: number;
  /** Playback rate (the player's speed) and effect, re-sent if the document is recreated. */
  rate: Speed;
  effect: OffscreenEffect;
}

let playback: Playback | null = null;
/** Bumped on every speak and stop; replies and events for an older id are ignored. */
let latestId = 0;
let controller: AbortController | null = null;
let creatingDocument: Promise<void> | null = null;
/** Latest speed, so a change during synthesis applies when playback starts. */
let pendingRate: Speed | null = null;

export const inworldProvider: VoiceProvider = {
  speak(text, lang, voice, speed, events) {
    stopPlayback();
    const id = ++latestId;
    pendingRate = speed;
    controller = new AbortController();
    void synthesizeAndPlay(id, text, lang, voice, events, controller.signal);
  },
  setSpeed(speed) {
    pendingRate = speed;
    const current = playback;
    if (!current) return controller !== null; // synthesizing: applied when playback starts
    current.rate = speed;
    void send({ target: "offscreen", type: "setRate", id: current.id, rate: speed });
    return true;
  },
  pause() {
    const current = playback;
    if (!current) return;
    void send({ target: "offscreen", type: "pause", id: current.id }).then((reply) => {
      if (reply?.currentTime !== undefined) current.lastTime = reply.currentTime;
    });
  },
  async resume() {
    const current = playback;
    if (!current) return false;
    await ensureOffscreenDocument();
    const reply = await send({ target: "offscreen", type: "resume", id: current.id });
    // Chrome closes a silent offscreen document after 30 s: load the audio again and seek.
    if (!reply?.ok) await send(playCommand(current, current.lastTime));
    return true;
  },
  stop() {
    stopPlayback();
  },
};

async function synthesizeAndPlay(
  id: number,
  text: string,
  lang: SupportedLanguage,
  voice: VoiceEntry,
  events: SpeakEvents,
  signal: AbortSignal,
): Promise<void> {
  if (!__INWORLD_API_KEY__) return events.onError("Inworld key missing in .env.local");
  if (!voice.inworldVoiceId) return events.onError(`voice "${voice.label}" is not set up in Inworld yet`);

  let response: Response;
  try {
    response = await fetch(INWORLD_TTS_URL, {
      method: "POST",
      headers: { Authorization: `Basic ${__INWORLD_API_KEY__}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        voiceId: voice.inworldVoiceId,
        modelId: INWORLD_MODEL_ID,
        language: LANGUAGES[lang].ttsLang,
        audioConfig: { audioEncoding: INWORLD_AUDIO_ENCODING, bitRate: INWORLD_BIT_RATE },
        timestampType: "WORD",
      }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) return; // stopped on purpose
    return events.onError(`Inworld could not be reached (${(error as Error).message})`);
  }
  const json = (await response.json().catch(() => ({}))) as InworldResponse;
  if (id !== latestId) return; // stopped or replaced while waiting
  if (!response.ok) return events.onError(`Inworld ${response.status}: ${json.message ?? response.statusText}`);
  if (!json.audioContent) return events.onError("Inworld returned no audio");
  console.info(`Voice: Inworld processed ${json.usage?.processedCharactersCount ?? "?"} characters`);

  const alignment = json.timestampInfo?.wordAlignment;
  const { wordChars, wordTimes } = mapWordsToText(alignment?.words ?? [], alignment?.wordStartTimeSeconds ?? []);
  playback = {
    id,
    audio: json.audioContent,
    textLength: text.length,
    wordChars,
    wordTimes,
    events,
    lastTime: 0,
    duration: 0,
    rate: pendingRate ?? 1,
    effect: voice.effect ?? null,
  };
  await ensureOffscreenDocument();
  if (id !== latestId) return;
  await send(playCommand(playback, 0));
}

function playCommand(current: Playback, startAt: number): OffscreenCommand {
  return { target: "offscreen", type: "play", id: current.id, audio: current.audio, startAt, rate: current.rate, effect: current.effect };
}

/** `words` covers every token of the input in order, so running lengths give each token's offset. */
function mapWordsToText(words: string[], starts: number[]): { wordChars: number[]; wordTimes: number[] } {
  const wordChars: number[] = [];
  const wordTimes: number[] = [];
  let offset = 0;
  words.forEach((word, index) => {
    if (starts[index] !== undefined) {
      wordChars.push(offset);
      wordTimes.push(starts[index]);
    }
    offset += word.length;
  });
  return { wordChars, wordTimes };
}

/** Character index reached at `time`: from word timestamps, else in proportion to the duration. */
function charIndexAt(current: Playback, time: number): number {
  if (current.wordTimes.length > 0) {
    let index = 0;
    for (let i = 0; i < current.wordTimes.length && current.wordTimes[i] <= time; i++) index = i;
    return Math.min(current.wordChars[index], current.textLength);
  }
  return current.duration > 0 ? Math.floor((time / current.duration) * current.textLength) : 0;
}

/** Events from the offscreen document. Registered at the top level so they wake the worker. */
chrome.runtime.onMessage.addListener((message: OffscreenEvent) => {
  if (message?.target !== "service-worker" || message.source !== "offscreen") return;
  const current = playback;
  if (!current || message.id !== current.id) return;
  switch (message.event) {
    case "playing":
      return current.events.onStart();
    case "time":
      current.lastTime = message.currentTime;
      current.duration = message.duration;
      return current.events.onProgress(charIndexAt(current, message.currentTime));
    case "ended":
      playback = null;
      void closeOffscreenDocument();
      return current.events.onEnd();
    case "error":
      return current.events.onError(message.message);
  }
});

function stopPlayback(): void {
  latestId++;
  controller?.abort();
  controller = null;
  if (playback) {
    playback = null;
    void send({ target: "offscreen", type: "stop" }).then(() => closeOffscreenDocument());
  }
}

async function send(command: OffscreenCommand): Promise<OffscreenReply | undefined> {
  try {
    return (await chrome.runtime.sendMessage(command)) as OffscreenReply | undefined;
  } catch {
    return undefined; // no offscreen document is listening
  }
}

async function ensureOffscreenDocument(): Promise<void> {
  const url = chrome.runtime.getURL(OFFSCREEN_PATH);
  const existing = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT], documentUrls: [url] });
  if (existing.length > 0) return;
  creatingDocument ??= chrome.offscreen
    .createDocument({ url: OFFSCREEN_PATH, reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK], justification: "Plays the Inworld voice reading the page" })
    .finally(() => { creatingDocument = null; });
  await creatingDocument;
}

async function closeOffscreenDocument(): Promise<void> {
  try {
    await chrome.offscreen.closeDocument();
  } catch {
    // Already closed.
  }
}
