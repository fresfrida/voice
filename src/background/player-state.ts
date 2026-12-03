// The single PlayerState. Saved to chrome.storage.session on every change (survives a
// service-worker restart), mirrored on the badge, and pushed to every open popup. The text being
// read is saved under its own key, only when it changes: progress commits come several times a
// second, and a long article must not be rewritten on each one.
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

/** The state and the reading position (small; written on every commit). */
const STORAGE_KEY = "voicePlayer";
/** The text being read (large; written once per read). */
const TEXT_KEY = "voiceReadingText";

/** The reading context without its text, as saved on every commit. */
type ReadingPosition = Omit<ReadingContext, "text">;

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
/** The text last saved under TEXT_KEY (null: none), so it is written only when it changes. */
let savedText: string | null = null;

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
  const saved = await chrome.storage.session.get([STORAGE_KEY, TEXT_KEY]);
  const stored = saved[STORAGE_KEY] as { state: PlayerState; reading: ReadingPosition | null } | undefined;
  if (!stored) return false;
  state = stored.state;
  // A position without its text (or the reverse) can't be resumed: Play then reads from the start.
  savedText = typeof saved[TEXT_KEY] === "string" ? saved[TEXT_KEY] : null;
  reading = stored.reading && savedText !== null ? { ...stored.reading, text: savedText } : null;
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
  await save();
  await updateBadges(previous, next);
  await broadcast();
}

/** Writes the state and position; the text only if it changed since it was last written. */
async function save(): Promise<void> {
  const position: ReadingPosition | null = reading && { language: reading.language, offset: reading.offset, charIndex: reading.charIndex };
  const text = reading?.text ?? null;
  if (text === savedText) {
    await chrome.storage.session.set({ [STORAGE_KEY]: { state, reading: position } });
    return;
  }
  savedText = text; // set before awaiting, so the commits that follow don't write it again
  if (text === null) {
    await chrome.storage.session.set({ [STORAGE_KEY]: { state, reading: null } });
    await chrome.storage.session.remove(TEXT_KEY);
  } else {
    await chrome.storage.session.set({ [STORAGE_KEY]: { state, reading: position }, [TEXT_KEY]: text });
  }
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
