// Offscreen document (reason AUDIO_PLAYBACK): plays the MP3 the service worker sends.
// It only has chrome.runtime, so everything arrives by message; it never reads storage.
import type { OffscreenCommand, OffscreenEvent, OffscreenEventBody, OffscreenReply } from "../shared/offscreen-messages";

const audio = new Audio();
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
audio.addEventListener("ended", () => report({ event: "ended" }));
audio.addEventListener("error", () => report({ event: "error", message: audio.error?.message || "audio could not play" }));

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
    case "play": {
      currentId = message.id;
      load(message.audio);
      const startAt = message.startAt;
      if (startAt > 0) {
        audio.addEventListener("loadedmetadata", () => { audio.currentTime = startAt; }, { once: true });
      }
      audio.play().catch((error: Error) => report({ event: "error", message: error.message }));
      sendResponse({ ok: true });
      return;
    }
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
      unload();
      sendResponse({ ok: true });
      return;
  }
});
