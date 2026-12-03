// Popup entry: finds its tab, connects to the service worker, sends commands, renders pushed state.
import { PLAYER_PORT_NAME, type PlayerCommand, type PlayerUpdate } from "../shared/types";
import { createView } from "./view";

async function main(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tab?.id;
  if (tabId === undefined) return;

  let port = connect();
  const send = (command: PlayerCommand) => port.postMessage(command);

  const view = createView(root, {
    play: () => send({ type: "play", tabId }),
    pause: () => send({ type: "pause", tabId }),
    stop: () => send({ type: "stop", tabId }),
    setLanguage: (language) => send({ type: "setLanguage", tabId, language }),
    setMaster: (enabled) => send({ type: "setMaster", tabId, enabled }),
    setVoice: (voiceKey) => send({ type: "setVoice", tabId, voiceKey }),
    setSpeed: (speed) => send({ type: "setSpeed", tabId, speed }),
    prefetchVoice: (voiceKey) => inBackground(() => send({ type: "prefetchVoice", tabId, voiceKey })),
  });

  function connect(): chrome.runtime.Port {
    const next = chrome.runtime.connect({ name: PLAYER_PORT_NAME });
    let accepted = false;
    next.onMessage.addListener((update: PlayerUpdate) => {
      accepted = true;
      if (update.type === "state") view.render(update.state);
    });
    // The service worker can restart; reconnect and ask for the state again. A port it refused
    // (this page opened in a tab, not as the popup) never got a state: don't retry in a loop.
    next.onDisconnect.addListener(() => {
      if (!accepted) return;
      port = connect();
      send({ type: "getState", tabId: tabId! });
    });
    return next;
  }

  send({ type: "getState", tabId });
}

/** Runs a hint at background priority (Scheduler API where available), so taps always go first. */
function inBackground(task: () => void): void {
  const scheduler = (globalThis as { scheduler?: { postTask?: (cb: () => void, options: { priority: string }) => Promise<unknown> } }).scheduler;
  if (scheduler?.postTask) void scheduler.postTask(task, { priority: "background" });
  else setTimeout(task, 0);
}

void main();
