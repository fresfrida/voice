// The single PlayerState. Saved to chrome.storage.session on every change (survives a
// service-worker restart), mirrored on the badge, and pushed to every open popup.
import { getSettings } from "../shared/settings";
import type { PlayerState, PlayerUpdate } from "../shared/types";
import type { SupportedLanguage } from "../config/languages";
import { DEFAULT_SPEED } from "../config/constants";
import { DEFAULT_VOICE_KEY, voiceByKey } from "../config/voices";
import { globalLook, iconStateFor, setIconState } from "./icon-state";

/** What is being spoken, kept so a pause can resume after a service-worker restart. */
export interface ReadingContext {
  text: string;
  language: SupportedLanguage;
  /** Where in `text` the current utterance starts. */
  offset: number;
  /** Last word boundary reached, as an index into `text`. */
  charIndex: number;
}

const STORAGE_KEY = "voicePlayer";

export const EMPTY_STATE: PlayerState = {
  tabId: null,
  status: "idle",
  title: "",
  hostname: "",
  language: null,
  languageChosenBy: "detected",
  progress: 0,
  voiceKey: DEFAULT_VOICE_KEY,
  speed: DEFAULT_SPEED,
};

let state: PlayerState = EMPTY_STATE;
let reading: ReadingContext | null = null;

/** Popups that are open, with the tab each one shows. */
const ports = new Map<chrome.runtime.Port, number>();

/** How a popup sees its tab. Set by the orchestrator (needs settings and tab info). */
let viewFor: (tabId: number) => Promise<PlayerState> = async () => state;

export function setViewFor(fn: (tabId: number) => Promise<PlayerState>): void {
  viewFor = fn;
}

/**
 * Resolves once the state saved before a service-worker restart is loaded: true if a read was
 * playing when the old worker stopped (its audio may still be sounding; the orchestrator silences it).
 */
export const ready: Promise<boolean> = (async () => {
  const stored = (await chrome.storage.session.get(STORAGE_KEY))[STORAGE_KEY] as
    | { state: PlayerState; reading: ReadingContext | null }
    | undefined;
  if (!stored) return false;
  state = stored.state;
  reading = stored.reading;
  // This worker restarted, so callbacks of any earlier utterance are gone.
  if (state.status === "playing") {
    state = { ...state, status: "paused" };
    return true;
  }
  if (state.status === "working") state = { ...state, status: "idle", progress: 0 };
  return false;
})();

export function getState(): PlayerState {
  return state;
}

export function getReading(): ReadingContext | null {
  return reading;
}

export function setReading(next: ReadingContext | null): void {
  reading = next;
}

/** The one way the state changes: save, update the badge, tell every open popup. */
export async function commit(next: PlayerState): Promise<void> {
  const previous = state;
  state = next;
  await chrome.storage.session.set({ [STORAGE_KEY]: { state, reading } });
  await updateBadges(previous, next);
  await broadcast();
}

export function addPort(port: chrome.runtime.Port, tabId: number): void {
  ports.set(port, tabId);
}

export function removePort(port: chrome.runtime.Port): void {
  ports.delete(port);
}

export async function broadcast(): Promise<void> {
  await Promise.all(
    Array.from(ports, async ([port, tabId]) => {
      const update: PlayerUpdate = { type: "state", state: await viewFor(tabId) };
      try {
        port.postMessage(update);
      } catch {
        ports.delete(port); // popup closed
      }
    }),
  );
}

async function updateBadges(previous: PlayerState, next: PlayerState): Promise<void> {
  const { masterEnabled, voiceId } = await getSettings();
  if (previous.tabId !== null && previous.tabId !== next.tabId) {
    await ignoreClosedTab(() => setIconState(previous.tabId, globalLook(masterEnabled)));
  }
  if (next.tabId !== null) {
    await ignoreClosedTab(() => setIconState(next.tabId, iconStateFor(next, masterEnabled, voiceByKey(voiceId).provider)));
  }
}

async function ignoreClosedTab(apply: () => Promise<void>): Promise<void> {
  try {
    await apply();
  } catch {
    // The tab is gone; nothing to show.
  }
}
