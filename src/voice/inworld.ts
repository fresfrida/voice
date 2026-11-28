// Inworld text-to-speech. The only file that knows Inworld.
// The text is synthesized in sentence chunks (src/voice/chunks.ts): chunk 1 plays as soon as it
// is back, and the next chunk is synthesized while the current one plays, so the first audio
// and a voice switch wait for one sentence, not the whole text. An offscreen document plays
// the MP3 chunks in order on one <audio> element.
import {
  type Speed,
  CHUNK_CACHE_SIZE,
  CHUNKED_PLAYBACK,
  INWORLD_AUDIO_ENCODING,
  INWORLD_BIT_RATE,
  INWORLD_MODEL_ID,
  INWORLD_TTS_URL,
} from "../config/constants";
import { LANGUAGES, type SupportedLanguage } from "../config/languages";
import type { VoiceEntry } from "../config/voices";
import type { OffscreenCommand, OffscreenEffect, OffscreenEvent, OffscreenReply } from "../shared/offscreen-messages";
import { splitIntoChunks, type TextChunk } from "./chunks";
import type { SpeakEvents, VoiceProvider } from "./provider";

const OFFSCREEN_PATH = "offscreen/offscreen.html";
/** Never more than this many synthesis requests in flight (current + next). */
const MAX_IN_FLIGHT = 2;

interface InworldResponse {
  audioContent?: string;
  usage?: { processedCharactersCount?: number };
  timestampInfo?: { wordAlignment?: { words?: string[]; wordStartTimeSeconds?: number[] } };
  message?: string;
}

/** Synthesized audio for one chunk, with word timings mapped to characters of that chunk. */
interface ChunkAudio {
  audio: string;
  wordChars: number[];
  wordTimes: number[];
  effect: OffscreenEffect;
}

interface ChunkState extends TextChunk {
  audio: ChunkAudio | null;
  /** Identifies the request that may fill this chunk; a stale reply (old voice) is ignored. */
  token: number;
  controller: AbortController | null;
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
}

let session: Session | null = null;
let nextSessionId = 1;
let nextToken = 1;
let creatingDocument: Promise<void> | null = null;
/** Most recently used chunks: voice + language + text → audio. */
const cache = new Map<string, ChunkAudio>();

export const inworldProvider: VoiceProvider = {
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

  switchVoice(voice, lang) {
    const s = session;
    if (!s || !CHUNKED_PLAYBACK) return false;
    s.voice = voice;
    s.lang = lang;
    // The chunk playing now finishes in the old voice; everything after it uses the new one.
    const from = s.playing === s.current ? s.current + 1 : s.current;
    for (const chunk of s.chunks.slice(from)) resetChunk(chunk);
    if (s.queued !== null) {
      s.queued = null;
      void send({ target: "offscreen", type: "clearQueue" });
    }
    if (from < s.chunks.length) request(s, from);
    return true;
  },

  prefetch(voice, lang) {
    const s = session;
    if (!s || !CHUNKED_PLAYBACK) return;
    const index = s.playing === s.current ? s.current + 1 : s.current;
    const chunk = s.chunks[index];
    const marker = `${voice.key}|${lang}|${index}`;
    if (!chunk || s.prefetched.has(marker) || cache.has(cacheKey(voice, lang, chunk.text))) return;
    if (inFlight(s) >= MAX_IN_FLIGHT) return;
    s.prefetched.add(marker);
    void synthesize(chunk.text, voice, lang, new AbortController().signal).catch(() => {
      // A failed prefetch only means the tap will synthesize normally.
    });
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
chrome.runtime.onMessage.addListener((message: OffscreenEvent) => {
  if (message?.target !== "service-worker" || message.source !== "offscreen") return;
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
      request(s, index + 1); // synthesize the next chunk while this one plays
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
        session = null;
        void closeOffscreenDocument();
        return s.events.onEnd();
      }
      s.current = index + 1;
      s.lastTime = 0;
      if (s.queued === index + 1) return; // the offscreen player starts it by itself
      s.playing = null;
      if (s.chunks[s.current].audio) playCurrentIfReady(s);
      else s.events.onWaiting(); // the next chunk is still being synthesized
      return;
    }
    case "error":
      return s.events.onError(message.message);
  }
});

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
        timestampType: "WORD",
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

  const alignment = json.timestampInfo?.wordAlignment;
  const audio: ChunkAudio = {
    audio: json.audioContent,
    ...mapWordsToText(alignment?.words ?? [], alignment?.wordStartTimeSeconds ?? []),
    effect: voice.effect ?? null,
  };
  cache.set(key, audio);
  while (cache.size > CHUNK_CACHE_SIZE) cache.delete(cache.keys().next().value!);
  return audio;
}

/** Keyed by the catalogue voice (not only its Inworld id), because the effect is part of the voice. */
function cacheKey(voice: VoiceEntry, lang: SupportedLanguage, text: string): string {
  return `${voice.key}|${voice.inworldVoiceId}|${lang}|${text}`;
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

/** Character index within a chunk at `time`: from word timestamps, else in proportion to the duration. */
function charIndexAt(chunk: ChunkState, time: number, duration: number): number {
  const audio = chunk.audio;
  if (audio && audio.wordTimes.length > 0) {
    let index = 0;
    for (let i = 0; i < audio.wordTimes.length && audio.wordTimes[i] <= time; i++) index = i;
    return Math.min(audio.wordChars[index], chunk.text.length);
  }
  return duration > 0 ? Math.floor((time / duration) * chunk.text.length) : 0;
}

function playCommand(s: Session, index: number, audio: ChunkAudio, startAt: number): OffscreenCommand {
  return { target: "offscreen", type: "play", id: audioId(s, index), audio: audio.audio, startAt, rate: s.rate, effect: audio.effect };
}

/** Offscreen audio ids encode the session and the chunk, so events from an old read are ignored. */
function audioId(s: Session, index: number): number {
  return s.id * 10_000 + index;
}

function indexOf(s: Session, id: number): number | null {
  const index = id - s.id * 10_000;
  return index >= 0 && index < s.chunks.length ? index : null;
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
  for (const chunk of s.chunks) chunk.controller?.abort();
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
