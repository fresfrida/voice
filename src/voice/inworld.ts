// Inworld text-to-speech. The only file that knows Inworld.
// The text is synthesized one sentence per chunk (src/voice/chunks.ts): chunk 1 plays as soon as
// it is back, and the next CHUNKS_AHEAD chunks are synthesized while the current one plays, so
// the first audio and a voice switch wait for one sentence, not the whole text. An offscreen document plays
// the MP3 chunks in order on one <audio> element.
import {
  type Speed,
  CHUNK_CACHE_SIZE,
  CHUNKED_PLAYBACK,
  CHUNKS_AHEAD,
  INWORLD_AUDIO_ENCODING,
  INWORLD_BIT_RATE,
  INWORLD_MODEL_ID,
  INWORLD_TTS_URL,
  SWITCH_TIMEOUT_MS,
} from "../config/constants";
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import type { VoiceEntry } from "../config/voices";
import { OFFSCREEN_PATH, type OffscreenCommand, type OffscreenEffect, type OffscreenReply } from "../shared/offscreen-messages";
import { isFromOffscreen, parseOffscreenEvent } from "../shared/validate";
import { splitIntoChunks, type TextChunk } from "./chunks";
import type { SpeakEvents, SwitchOutcome, VoiceProvider } from "./provider";

/** Never more than this many synthesis requests in flight (the chunks ahead). */
const MAX_IN_FLIGHT = CHUNKS_AHEAD;

interface InworldResponse {
  audioContent?: string;
  usage?: { processedCharactersCount?: number };
  message?: string;
}

/** Synthesized audio for one chunk. */
interface ChunkAudio {
  audio: string;
  effect: OffscreenEffect;
}

interface ChunkState extends TextChunk {
  audio: ChunkAudio | null;
  /** Identifies the request that may fill this chunk; a stale reply (old voice) is ignored. */
  token: number;
  controller: AbortController | null;
}

/**
 * A voice (or language) switch waiting for its audio. The old voice keeps playing; the new one
 * takes over from the start of whichever sentence is playing when its audio for that sentence is
 * ready. Only one switch request is in flight at a time: the current sentence first, then the next.
 */
interface PendingSwitch {
  voice: VoiceEntry;
  lang: SupportedLanguage;
  /** New-voice audio by chunk index. */
  audio: Map<number, ChunkAudio>;
  requests: Map<number, AbortController>;
  timer: ReturnType<typeof setTimeout>;
  /** The new audio was sent to the player; waiting for it to be heard. */
  applied: boolean;
  onSettled(outcome: SwitchOutcome): void;
}

/** A hover prefetch in flight, keyed by its cache key, so a tap on that voice can reuse it. */
interface Prefetch {
  controller: AbortController;
  promise: Promise<ChunkAudio>;
}

/** One read: its chunks, where playback is, and the voice and language for chunks still to come. */
interface Session {
  id: number;
  chunks: ChunkState[];
  voice: VoiceEntry;
  lang: SupportedLanguage;
  events: SpeakEvents;
  rate: Speed;
  /** Index of the chunk being played, or waited for. */
  current: number;
  /** Index loaded in the offscreen player (playing or paused), or null in a gap between chunks. */
  playing: number | null;
  /** Index sent with `enqueue`, to start right after `playing`. */
  queued: number | null;
  paused: boolean;
  lastTime: number;
  duration: number;
  /** Voices already prefetched for a chunk (voice key + chunk index), so each happens once. */
  prefetched: Set<string>;
  prefetches: Map<string, Prefetch>;
  switching: PendingSwitch | null;
}

let session: Session | null = null;
let nextSessionId = 1;
let nextToken = 1;
let creatingDocument: Promise<void> | null = null;
/** Most recently used chunks: voice + language + text → audio. */
const cache = new Map<string, ChunkAudio>();

export const inworldProvider: VoiceProvider = {
  async hasVoiceFor() {
    return true; // every Inworld voice speaks every supported language
  },
  speak(text, lang, voice, speed, events) {
    stopSession();
    const chunks = splitIntoChunks(text).map((chunk) => ({ ...chunk, audio: null, token: 0, controller: null }));
    session = {
      id: nextSessionId++,
      chunks,
      voice,
      lang,
      events,
      rate: speed,
      current: 0,
      playing: null,
      queued: null,
      paused: false,
      lastTime: 0,
      duration: 0,
      prefetched: new Set(),
      prefetches: new Map(),
      switching: null,
    };
    if (chunks.length === 0) return events.onEnd();
    // The first request goes out at once; the offscreen document is prepared in parallel.
    request(session, 0);
    void ensureOffscreenDocument();
  },

  setSpeed(speed) {
    if (!session) return false;
    session.rate = speed;
    if (session.playing !== null) void send({ target: "offscreen", type: "setRate", id: audioId(session, session.playing), rate: speed });
    return true; // otherwise applied when the next chunk starts
  },

  switchVoice(voice, lang, onSettled) {
    const s = session;
    if (!s || !CHUNKED_PLAYBACK) return false;
    settleSwitch(s, "cancelled"); // the last tap wins
    // Only the new voice's sentence is wanted now: abort old-voice requests and other prefetches.
    // Old-voice chunks already synthesized stay queued, so the old voice keeps talking meanwhile.
    for (const chunk of s.chunks) if (chunk.controller) resetChunk(chunk);
    const keep = s.chunks[s.current] ? cacheKey(voice, lang, s.chunks[s.current].text) : "";
    for (const [key, prefetch] of s.prefetches) {
      if (key !== keep) {
        prefetch.controller.abort();
        s.prefetches.delete(key);
      }
    }
    const pending: PendingSwitch = {
      voice,
      lang,
      audio: new Map(),
      requests: new Map(),
      timer: setTimeout(() => onSwitchTimeout(s, pending), SWITCH_TIMEOUT_MS),
      applied: false,
      onSettled,
    };
    s.switching = pending;
    requestSwitchAudio(s);
    return true;
  },

  prefetch(voice, lang) {
    const s = session;
    if (!s || !CHUNKED_PLAYBACK || s.switching) return;
    // A switch starts from the current sentence, so that is the one worth preparing.
    const index = s.current;
    const chunk = s.chunks[index];
    const marker = `${voice.key}|${lang}|${index}`;
    const key = chunk ? cacheKey(voice, lang, chunk.text) : "";
    if (!chunk || s.prefetched.has(marker) || cache.has(key) || s.prefetches.has(key)) return;
    if (inFlight(s) >= MAX_IN_FLIGHT) return;
    s.prefetched.add(marker);
    const controller = new AbortController();
    const promise = synthesize(chunk.text, voice, lang, controller.signal);
    s.prefetches.set(key, { controller, promise });
    promise.then(
      () => s.prefetches.delete(key),
      () => s.prefetches.delete(key), // a failed prefetch only means a tap synthesizes normally
    );
  },

  pause() {
    const s = session;
    if (!s) return;
    s.paused = true;
    if (s.playing === null) return;
    void send({ target: "offscreen", type: "pause", id: audioId(s, s.playing) }).then((reply) => {
      if (reply?.currentTime !== undefined) s.lastTime = reply.currentTime;
    });
  },

  async resume() {
    const s = session;
    if (!s) return false;
    s.paused = false;
    await ensureOffscreenDocument();
    // A switch made while paused starts on Play, from the paused sentence, once its audio is ready.
    if (applySwitchIfReady(s)) return true;
    if (s.playing === null) {
      playCurrentIfReady(s); // paused in a gap between chunks
      return true;
    }
    const reply = await send({ target: "offscreen", type: "resume", id: audioId(s, s.playing) });
    // Chrome closes a silent offscreen document after 30 s: load the chunk again and seek.
    if (!reply?.ok) {
      const chunk = s.chunks[s.playing];
      if (chunk.audio) {
        await send(playCommand(s, s.playing, chunk.audio, s.lastTime));
        s.queued = null;
        enqueueNextIfReady(s);
      }
    }
    return true;
  },

  stop() {
    stopSession();
  },
  async stopLeftover() {
    // The old worker's session is gone, so an offscreen document still open belongs to no read.
    if (session) return;
    const url = chrome.runtime.getURL(OFFSCREEN_PATH);
    const existing = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT], documentUrls: [url] });
    if (existing.length === 0) return;
    await send({ target: "offscreen", type: "stop" });
    await closeOffscreenDocument();
  },
};

/** Synthesizes a chunk (from the cache if possible) and plays or queues it when it arrives. */
function request(s: Session, index: number): void {
  const chunk = s.chunks[index];
  if (!chunk || chunk.audio || chunk.controller) return;
  const token = nextToken++;
  chunk.token = token;
  const controller = new AbortController();
  chunk.controller = controller;
  const { voice, lang } = s;
  synthesize(chunk.text, voice, lang, controller.signal).then(
    (audio) => {
      if (session !== s || chunk.token !== token) return; // stopped, or the voice changed meanwhile
      chunk.controller = null;
      chunk.audio = audio;
      onChunkReady(s, index);
    },
    (error: Error) => {
      if (controller.signal.aborted || session !== s || chunk.token !== token) return;
      chunk.controller = null;
      s.events.onError(error.message);
    },
  );
}

function onChunkReady(s: Session, index: number): void {
  if (index === s.current) playCurrentIfReady(s);
  else if (index === s.current + 1) enqueueNextIfReady(s);
}

function playCurrentIfReady(s: Session): void {
  const chunk = s.chunks[s.current];
  if (s.paused || s.playing !== null || !chunk?.audio) return;
  s.playing = s.current;
  s.lastTime = 0;
  void (async () => {
    await ensureOffscreenDocument();
    if (session !== s || s.playing !== s.current) return;
    await send(playCommand(s, s.current, chunk.audio!, 0));
  })();
}

function enqueueNextIfReady(s: Session): void {
  const next = s.current + 1;
  const chunk = s.chunks[next];
  if (s.playing !== s.current || s.queued === next || !chunk?.audio) return;
  s.queued = next;
  void send({ target: "offscreen", type: "enqueue", id: audioId(s, next), audio: chunk.audio.audio, effect: chunk.audio.effect });
}

/** Events from the offscreen document. Registered at the top level so they wake the worker. */
chrome.runtime.onMessage.addListener((raw: unknown, sender) => {
  // Only our offscreen document, with known values; anything else is ignored.
  if (!isFromOffscreen(sender)) return;
  const message = parseOffscreenEvent(raw);
  if (!message) return;
  const s = session;
  if (!s) return;
  const index = indexOf(s, message.id);
  if (index === null) return;
  switch (message.event) {
    case "playing":
      s.current = index;
      s.playing = index;
      if (s.queued === index) s.queued = null;
      s.events.onStart();
      if (s.switching?.applied) settleSwitch(s, "switched"); // the new voice is heard
      if (s.switching) {
        // The old voice moved on to this sentence: aim the switch at it.
        requestSwitchAudio(s);
        if (applySwitchIfReady(s)) return;
      } else {
        requestAhead(s, index); // synthesize the next chunks while this one plays
      }
      enqueueNextIfReady(s);
      return;
    case "time": {
      if (index !== s.playing) return;
      s.lastTime = message.currentTime;
      s.duration = message.duration;
      const chunk = s.chunks[index];
      return s.events.onProgress(chunk.start + charIndexAt(chunk, message.currentTime, message.duration));
    }
    case "ended": {
      if (index !== s.playing) return;
      if (index === s.chunks.length - 1) {
        settleSwitch(s, "cancelled");
        session = null;
        void closeOffscreenDocument();
        return s.events.onEnd();
      }
      s.current = index + 1;
      s.lastTime = 0;
      if (s.queued === index + 1) return; // the offscreen player starts it by itself
      s.playing = null;
      if (s.switching) {
        requestSwitchAudio(s);
        if (applySwitchIfReady(s)) return;
      }
      if (s.chunks[s.current].audio) playCurrentIfReady(s);
      else s.events.onWaiting(); // the next chunk is still being synthesized
      return;
    }
    case "error":
      return s.events.onError(message.message);
  }
});

/** Requests the new voice's audio for the current sentence, then the next (one at a time). */
function requestSwitchAudio(s: Session): void {
  const pending = s.switching;
  if (!pending || pending.applied) return;
  // Sentences the old voice has already passed are no longer needed.
  for (const [index, controller] of pending.requests) {
    if (index < s.current) {
      controller.abort();
      pending.requests.delete(index);
    }
  }
  for (const index of pending.audio.keys()) if (index < s.current) pending.audio.delete(index);
  if (pending.requests.size > 0) return;
  const index = [s.current, s.current + 1].find((i) => s.chunks[i] && !pending.audio.has(i));
  if (index === undefined) return;

  const text = s.chunks[index].text;
  const prefetch = s.prefetches.get(cacheKey(pending.voice, pending.lang, text));
  const controller = prefetch?.controller ?? new AbortController();
  pending.requests.set(index, controller);
  (prefetch?.promise ?? synthesize(text, pending.voice, pending.lang, controller.signal)).then(
    (audio) => {
      if (session !== s || s.switching !== pending) return;
      pending.requests.delete(index);
      pending.audio.set(index, audio);
      if (!applySwitchIfReady(s)) requestSwitchAudio(s);
    },
    (error: Error) => {
      if (controller.signal.aborted || session !== s || s.switching !== pending) return;
      console.warn(`Voice: switching to ${pending.voice.label} failed (${error.message})`);
      failSwitch(s);
    },
  );
}

/**
 * Hands over to the new voice from the start of the current sentence, if its audio is ready and
 * playback is not paused. Returns true if it did.
 */
function applySwitchIfReady(s: Session): boolean {
  const pending = s.switching;
  const audio = pending?.audio.get(s.current);
  if (!pending || pending.applied || s.paused || !audio) return false;
  clearTimeout(pending.timer);
  pending.applied = true;
  s.voice = pending.voice;
  s.lang = pending.lang;
  for (const chunk of s.chunks) resetChunk(chunk); // old-voice audio is no longer wanted
  for (const [index, ready] of pending.audio) s.chunks[index].audio = ready;
  // A new id: events still coming from the old voice's audio of this same sentence are ignored.
  s.id = nextSessionId++;
  s.playing = s.current;
  s.queued = null;
  s.lastTime = 0;
  s.prefetched.clear();
  void (async () => {
    await ensureOffscreenDocument();
    if (session !== s || s.playing !== s.current) return;
    await send(playCommand(s, s.current, audio, 0, true));
  })();
  return true;
}

function onSwitchTimeout(s: Session, pending: PendingSwitch): void {
  if (session !== s || s.switching !== pending || pending.applied) return;
  if (s.paused && pending.audio.has(s.current)) return; // ready: it starts on Play
  console.warn(`Voice: switching to ${pending.voice.label} timed out after ${SWITCH_TIMEOUT_MS} ms`);
  failSwitch(s);
}

/** The new voice could not be had in time: the old voice carries on and synthesizes ahead again. */
function failSwitch(s: Session): void {
  settleSwitch(s, "failed");
  if (s.playing === s.current) {
    requestAhead(s, s.current);
    enqueueNextIfReady(s);
  } else {
    request(s, s.current); // in a gap: its old-voice request was aborted at the tap
    request(s, s.current + 1);
    playCurrentIfReady(s);
  }
}

/** Ends the pending switch (if any): stops its timer and requests and reports the outcome once. */
function settleSwitch(s: Session, outcome: SwitchOutcome): void {
  const pending = s.switching;
  if (!pending) return;
  s.switching = null;
  clearTimeout(pending.timer);
  for (const controller of pending.requests.values()) controller.abort();
  pending.onSettled(outcome);
}

async function synthesize(text: string, voice: VoiceEntry, lang: SupportedLanguage, signal: AbortSignal): Promise<ChunkAudio> {
  const key = cacheKey(voice, lang, text);
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key); // move to most recently used
    cache.set(key, cached);
    return cached;
  }
  if (!__INWORLD_API_KEY__) throw new Error("Inworld key missing in .env.local");
  if (!voice.inworldVoiceId) throw new Error(`voice "${voice.label}" is not set up in Inworld yet`);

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
      }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error(`Inworld could not be reached (${(error as Error).message})`);
  }
  const json = (await response.json().catch(() => ({}))) as InworldResponse;
  if (!response.ok) throw new Error(`Inworld ${response.status}: ${json.message ?? response.statusText}`);
  if (!json.audioContent) throw new Error("Inworld returned no audio");
  console.info(`Voice: Inworld processed ${json.usage?.processedCharactersCount ?? "?"} characters`);

  const audio: ChunkAudio = { audio: json.audioContent, effect: voice.effect ?? null };
  cache.set(key, audio);
  while (cache.size > CHUNK_CACHE_SIZE) cache.delete(cache.keys().next().value!);
  return audio;
}

/** Keyed by the catalogue voice (not only its Inworld id), because the effect is part of the voice. */
function cacheKey(voice: VoiceEntry, lang: SupportedLanguage, text: string): string {
  return `${voice.key}|${voice.inworldVoiceId}|${lang}|${text}`;
}

/** Character index within a chunk at `time`, in proportion to the duration (no word timestamps). */
function charIndexAt(chunk: ChunkState, time: number, duration: number): number {
  return duration > 0 ? Math.min(chunk.text.length, Math.floor((time / duration) * chunk.text.length)) : 0;
}

function playCommand(s: Session, index: number, audio: ChunkAudio, startAt: number, fade = false): OffscreenCommand {
  return { target: "offscreen", type: "play", id: audioId(s, index), audio: audio.audio, startAt, rate: s.rate, effect: audio.effect, fade };
}

/** Offscreen audio ids encode the session and the chunk, so events from an old read are ignored. */
function audioId(s: Session, index: number): number {
  return s.id * 10_000 + index;
}

function indexOf(s: Session, id: number): number | null {
  const index = id - s.id * 10_000;
  return index >= 0 && index < s.chunks.length ? index : null;
}

/** Requests the CHUNKS_AHEAD chunks after `index` (each at most once). */
function requestAhead(s: Session, index: number): void {
  for (let next = index + 1; next <= index + CHUNKS_AHEAD; next++) request(s, next);
}

function inFlight(s: Session): number {
  return s.chunks.filter((chunk) => chunk.controller !== null).length;
}

function resetChunk(chunk: ChunkState): void {
  chunk.controller?.abort();
  chunk.controller = null;
  chunk.audio = null;
  chunk.token = 0;
}

function stopSession(): void {
  const s = session;
  session = null;
  if (!s) return;
  settleSwitch(s, "cancelled");
  for (const chunk of s.chunks) chunk.controller?.abort();
  for (const prefetch of s.prefetches.values()) prefetch.controller.abort();
  void send({ target: "offscreen", type: "stop" }).then(() => closeOffscreenDocument());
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
