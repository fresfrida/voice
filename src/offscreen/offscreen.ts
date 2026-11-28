// Offscreen document (reason AUDIO_PLAYBACK): plays the MP3 the service worker sends.
// It only has chrome.runtime, so everything arrives by message; it never reads storage.
import type { OffscreenCommand, OffscreenEffect, OffscreenEvent, OffscreenEventBody, OffscreenReply } from "../shared/offscreen-messages";
import { connectRobotEffect } from "./robot-effect";

const audio = new Audio();
// Speed changes keep the voice's pitch.
audio.preservesPitch = true;
let currentId = -1;
let objectUrl: string | null = null;

function report(event: OffscreenEventBody): void {
  const message = { target: "service-worker", source: "offscreen", id: currentId, ...event } as OffscreenEvent;
  void chrome.runtime.sendMessage(message).catch(() => {
    // The service worker is starting up or gone; it re-syncs on the next command.
  });
}

audio.addEventListener("playing", () => report({ event: "playing" }));
audio.addEventListener("timeupdate", () =>
  report({ event: "time", currentTime: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : 0 }),
);
audio.addEventListener("ended", () => {
  report({ event: "ended" });
  playNextQueued();
});
audio.addEventListener("error", () => report({ event: "error", message: audio.error?.message || "audio could not play" }));

/**
 * Web Audio routing for effects. A media element can be attached to Web Audio only once, so the
 * graph is created on the first effect and kept; afterwards every voice goes through it (dry
 * voices straight to the speakers). If Web Audio fails before attaching, playback stays dry.
 */
let graph: { ctx: AudioContext; source: MediaElementAudioSourceNode } | null = null;
let disconnectEffect: (() => void) | null = null;

function applyEffect(effect: OffscreenEffect): void {
  if (!effect && !graph) return; // never attached: the element plays directly
  try {
    if (!graph) {
      const ctx = new AudioContext();
      graph = { ctx, source: ctx.createMediaElementSource(audio) };
    }
    void graph.ctx.resume();
    disconnectEffect?.();
    disconnectEffect = null;
    graph.source.disconnect();
    if (effect === "robot") {
      disconnectEffect = connectRobotEffect(graph.ctx, graph.source, graph.ctx.destination);
    } else {
      graph.source.connect(graph.ctx.destination);
    }
  } catch (error) {
    console.error("Voice: effect failed, playing dry", error);
    if (graph) {
      try {
        graph.source.disconnect();
        graph.source.connect(graph.ctx.destination);
      } catch {
        // Nothing more to do; the error is logged.
      }
    }
  }
}

/** The next chunk, played the moment the current one ends (no message round trip). */
let queued: { id: number; audio: string; effect: OffscreenEffect } | null = null;
let currentRate = 1;

function start(id: number, base64: string, effect: OffscreenEffect, startAt: number): void {
  currentId = id;
  load(base64);
  setRate(currentRate); // after load: a new src resets playbackRate to defaultPlaybackRate
  applyEffect(effect);
  if (startAt > 0) {
    audio.addEventListener("loadedmetadata", () => { audio.currentTime = startAt; }, { once: true });
  }
  audio.play().catch((error: Error) => report({ event: "error", message: error.message }));
}

function playNextQueued(): void {
  const next = queued;
  queued = null;
  if (next) start(next.id, next.audio, next.effect, 0);
  else currentId = -1; // idle until the service worker sends the next chunk
}

function setRate(rate: number): void {
  currentRate = rate;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
}

function load(base64: string): void {
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  objectUrl = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
  audio.src = objectUrl;
}

function unload(): void {
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
  currentId = -1;
}

chrome.runtime.onMessage.addListener((message: OffscreenCommand, _sender, sendResponse: (reply: OffscreenReply) => void) => {
  if (message?.target !== "offscreen") return;
  switch (message.type) {
    case "play":
      queued = null;
      currentRate = message.rate;
      start(message.id, message.audio, message.effect, message.startAt);
      sendResponse({ ok: true });
      return;
    case "enqueue":
      if (currentId === -1) start(message.id, message.audio, message.effect, 0); // idle: play now
      else queued = { id: message.id, audio: message.audio, effect: message.effect };
      sendResponse({ ok: true });
      return;
    case "clearQueue":
      queued = null;
      sendResponse({ ok: true });
      return;
    case "setRate":
      if (message.id === currentId) setRate(message.rate);
      sendResponse({ ok: message.id === currentId });
      return;
    case "pause":
      if (message.id === currentId) audio.pause();
      sendResponse({ ok: message.id === currentId, currentTime: audio.currentTime });
      return;
    case "resume":
      if (message.id !== currentId || !objectUrl) {
        sendResponse({ ok: false });
        return;
      }
      audio.play().catch((error: Error) => report({ event: "error", message: error.message }));
      sendResponse({ ok: true });
      return;
    case "stop":
      queued = null;
      unload();
      sendResponse({ ok: true });
      return;
  }
});
