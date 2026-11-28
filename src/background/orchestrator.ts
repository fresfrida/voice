// Player commands, and the one place the pipeline steps are chained:
// extract → language → [translate: future] → voice.
import { FLAGS } from "../config/flags";
import { PAUSE_METHOD } from "../config/constants";
import type { SupportedLanguage } from "../config/languages";
import { detectLanguage } from "../language/detect";
import { getSettings, updateSettings } from "../shared/settings";
import type { ExtractedPage, PlayerCommand, PlayerError, PlayerState } from "../shared/types";
import { VOICE_PROVIDER, type Speed } from "../config/constants";
import { voiceByKey } from "../config/voices";
import { browserProvider } from "../voice/browser";
import { inworldProvider } from "../voice/inworld";
import type { VoiceProvider } from "../voice/provider";
import { setLookEverywhere } from "./icon-state";
import {
  EMPTY_STATE,
  commit,
  getReading,
  getState,
  ready,
  setReading,
  setViewFor,
  type ReadingContext,
} from "./player-state";

const SENTENCE_END = /[。！？.!?]/g;

/** Bumped on every start, pause-by-restart and stop, so late events of an old utterance are ignored. */
let generation = 0;
/** True while an utterance started by this worker instance exists (playing or natively paused). */
let utteranceAlive = false;

/** The active voice provider: free Chrome voice while building, Inworld for the demo. */
const voice: VoiceProvider = VOICE_PROVIDER === "inworld" ? inworldProvider : browserProvider;

setViewFor(viewFor);

export async function handleCommand(command: PlayerCommand): Promise<void> {
  await ready;
  switch (command.type) {
    case "getState":
      return; // the caller already registered the port; broadcast happens below
    case "play":
      return play(command.tabId);
    case "pause":
      return pause(command.tabId);
    case "stop":
      return stop(command.tabId);
    case "setLanguage":
      return setLanguage(command.tabId, command.language);
    case "setMaster":
      return setMaster(command.enabled);
    case "setVoice":
      return setVoice(command.tabId, command.voiceKey);
    case "setSpeed":
      return setSpeed(command.tabId, command.speed);
    case "prefetchVoice":
      return prefetchVoice(command.tabId, command.voiceKey);
  }
}

/** Keyboard shortcut: pause if this tab is playing, else play (start or resume). */
export async function togglePlayback(tabId: number): Promise<void> {
  await ready;
  const state = getState();
  if (state.tabId === tabId && state.status === "playing") return pause(tabId);
  return play(tabId);
}

async function play(tabId: number): Promise<void> {
  const state = getState();
  if (state.tabId === tabId) {
    if (state.status === "paused") return resume();
    if (state.status === "playing" || state.status === "working") return;
  }
  return startRead(tabId);
}

async function startRead(tabId: number): Promise<void> {
  await silence();
  const settings = await getSettings();
  if (!FLAGS.HEAR || !settings.masterEnabled) {
    await commit({ ...(await idleStateFor(tabId)), status: "off" });
    return;
  }

  const gen = generation;
  const base = await idleStateFor(tabId);
  await commit({ ...base, status: "working", progress: null });

  const page = await extractFromTab(tabId);
  if (gen !== generation) return; // stopped while extracting
  if (page === null) return fail(base, { kind: "cannotRead" });
  if (!page.text) return fail(base, { kind: "noText" });

  const hostname = safeHostname(page.url);
  const siteChoice = (await getSettings()).languageBySite[hostname];
  const detected = siteChoice ? null : detectLanguage(page.text, page.htmlLang);
  const withPage: PlayerState = { ...base, status: "working", progress: null, title: page.title || base.title, hostname: hostname || base.hostname };
  if (detected?.code === "unsupported") return fail(withPage, { kind: "unknownLanguage" });
  const language = siteChoice ?? (detected!.code as SupportedLanguage);

  // Future translate step goes here (FLAGS.TRANSLATION); not built.

  await commit({ ...withPage, language, languageChosenBy: siteChoice ? "site" : "detected" });
  await speakFrom({ text: page.text, language, offset: 0, charIndex: 0 });
}

/** Speaks reading.text from reading.offset, reporting progress over the whole text. */
async function speakFrom(context: ReadingContext): Promise<void> {
  const gen = ++generation;
  setReading(context);
  const settings = await getSettings();
  const chosenVoice = voiceByKey(settings.voiceId);
  if (gen !== generation) return; // stopped meanwhile
  utteranceAlive = true;
  const current = () => gen === generation;
  const whole = context.text.length;

  voice.speak(context.text.slice(context.offset), context.language, chosenVoice, settings.speed, {
    onStart: () => {
      if (current()) void commit({ ...getState(), status: "playing", pendingVoice: undefined, error: undefined });
    },
    onWaiting: () => {
      // Only a voice or language switch shows a status; an ordinary gap between chunks is silent.
      if (current() && getState().pendingVoice) void commit({ ...getState(), status: "working" });
    },
    onProgress: (charIndex) => {
      if (!current()) return;
      const reading = getReading();
      if (reading) reading.charIndex = context.offset + charIndex;
      void commit({ ...getState(), progress: (context.offset + charIndex) / whole });
    },
    onEnd: () => {
      if (!current()) return;
      utteranceAlive = false;
      setReading(null);
      void commit({ ...getState(), status: "ended", progress: 1 });
    },
    onInterrupted: () => {
      if (!current()) return;
      utteranceAlive = false;
      void commit({ ...getState(), status: "idle", progress: 0 });
    },
    onError: (message) => {
      if (!current()) return;
      utteranceAlive = false;
      void commit({ ...getState(), status: "error", error: { kind: "speechFailed", detail: message } });
    },
  });
}

async function pause(tabId: number): Promise<void> {
  const state = getState();
  if (state.tabId !== tabId || state.status !== "playing") return;
  if (PAUSE_METHOD === "native" && utteranceAlive) {
    voice.pause();
  } else {
    await silence(); // resume() speaks again from the sentence start
  }
  await commit({ ...getState(), status: "paused" });
}

async function resume(): Promise<void> {
  if (PAUSE_METHOD === "native" && utteranceAlive && (await voice.resume())) {
    await commit({ ...getState(), status: "playing" });
    return;
  }
  return speakFromCurrentSentence({});
}

/** Speaks again from the start of the sentence being read, optionally in another language. */
async function speakFromCurrentSentence(change: { language?: SupportedLanguage }): Promise<void> {
  const reading = getReading();
  if (!reading) return startRead(getState().tabId!);
  await silence();
  const from = sentenceStart(reading.text, reading.charIndex);
  await speakFrom({ ...reading, ...change, offset: from, charIndex: from });
}

/**
 * Saves the speed for every page. Inworld changes it instantly with no new request; the Chrome
 * voice can't change mid-utterance, so it continues from the current sentence at the new speed.
 */
async function setSpeed(tabId: number, speed: Speed): Promise<void> {
  await updateSettings({ speed });
  const state = getState();
  if (state.tabId !== tabId || !utteranceAlive) return; // applies on the next Play
  if (voice.setSpeed(speed)) return;
  if (state.status === "playing") return speakFromCurrentSentence({});
  if (state.status === "paused") await silence(); // Play then speaks from the sentence at the new speed
}

/** Saves the voice for every language; a read in progress continues from its sentence in it. */
async function setVoice(tabId: number, voiceKey: string): Promise<void> {
  await updateSettings({ voiceId: voiceByKey(voiceKey).key });
  const state = getState();
  if (state.tabId !== tabId) return; // the popup re-renders with the new voice
  if (state.status === "playing" || state.status === "paused") {
    // Inworld: the current sentence finishes, the next one comes in the new voice.
    const reading = getReading();
    if (reading && utteranceAlive && voice.switchVoice(voiceByKey(voiceKey), reading.language)) {
      await commit({ ...state, pendingVoice: voiceByKey(voiceKey).key });
      return;
    }
    await commit({ ...state, status: "working", progress: state.progress });
    return speakFromCurrentSentence({});
  }
  if (state.status === "working") return startRead(tabId);
}

/** Hover or focus on a voice chip while reading: synthesize the next part in that voice early. */
async function prefetchVoice(tabId: number, voiceKey: string): Promise<void> {
  const state = getState();
  const reading = getReading();
  if (state.tabId !== tabId || state.status !== "playing" || !reading || !utteranceAlive) return;
  voice.prefetch(voiceByKey(voiceKey), reading.language);
}

async function stop(tabId: number): Promise<void> {
  const state = getState();
  if (state.tabId !== tabId) return;
  await silence();
  setReading(null);
  await commit({ ...state, status: "idle", progress: 0, error: undefined });
}

/** Navigation or tab close: stop if this tab is the one being read. */
export async function stopIfReading(tabId: number): Promise<void> {
  await ready;
  if (getState().tabId !== tabId) return;
  await silence();
  setReading(null);
  await commit(EMPTY_STATE);
}

async function setLanguage(tabId: number, language: SupportedLanguage | "auto"): Promise<void> {
  const state = getState();
  const hostname = state.tabId === tabId && state.hostname ? state.hostname : (await tabInfo(tabId)).hostname;
  if (hostname) {
    const languageBySite = { ...(await getSettings()).languageBySite };
    if (language === "auto") delete languageBySite[hostname];
    else languageBySite[hostname] = language;
    await updateSettings({ languageBySite });
  }
  if (state.tabId !== tabId) return; // the popup re-renders from the saved choice
  if ((state.status === "playing" || state.status === "paused") && getReading() && language !== "auto") {
    // Same text, new language: Inworld switches at the next sentence; otherwise restart from this one.
    const reading = getReading()!;
    if (utteranceAlive && voice.switchVoice(voiceByKey((await getSettings()).voiceId), language)) {
      setReading({ ...reading, language });
      await commit({ ...state, language, languageChosenBy: "site", pendingVoice: state.voiceKey });
      return;
    }
    await commit({ ...state, status: "working", language, languageChosenBy: "site" });
    return speakFromCurrentSentence({ language });
  }
  if (["working", "playing", "paused"].includes(state.status)) return startRead(tabId);
  // Finished or failed read on this tab: show the new choice without reading again.
  const chosen = language === "auto" ? null : language;
  const shown = chosen ?? (state.languageChosenBy === "detected" ? state.language : null);
  await commit({ ...state, language: shown, languageChosenBy: chosen ? "site" : "detected" });
}

async function setMaster(enabled: boolean): Promise<void> {
  if (!enabled) {
    await silence();
    setReading(null);
  }
  await updateSettings({ masterEnabled: enabled });
  await setLookEverywhere(enabled);
  const state = getState();
  const wasReading = ["working", "playing", "paused", "off"].includes(state.status);
  await commit(wasReading ? { ...state, status: "idle", progress: 0 } : state);
}

/** How a popup on `tabId` sees the player. */
async function viewFor(tabId: number): Promise<PlayerState> {
  const settings = await getSettings();
  const state = getState();
  const base = state.tabId === tabId && state.status !== "idle" ? state : await idleStateFor(tabId);
  const view = { ...base, voiceKey: voiceByKey(settings.voiceId).key, speed: settings.speed };
  if (!settings.masterEnabled) return { ...view, status: "off", progress: 0, error: undefined };
  return view;
}

/** A ready state for a tab: its title and host, and the site's saved language if any. */
async function idleStateFor(tabId: number): Promise<PlayerState> {
  const { title, hostname } = await tabInfo(tabId);
  const siteChoice = hostname ? (await getSettings()).languageBySite[hostname] : undefined;
  const state = getState();
  const sameTab = state.tabId === tabId;
  return {
    ...EMPTY_STATE,
    tabId,
    title: title || (sameTab ? state.title : ""),
    hostname: hostname || (sameTab ? state.hostname : ""),
    language: siteChoice ?? null,
    languageChosenBy: siteChoice ? "site" : "detected",
  };
}

/** Title and host of a tab. Readable because opening the popup or the shortcut grants activeTab. */
async function tabInfo(tabId: number): Promise<{ title: string; hostname: string }> {
  try {
    const tab = await chrome.tabs.get(tabId);
    return { title: tab.title ?? "", hostname: safeHostname(tab.url ?? "") };
  } catch {
    return { title: "", hostname: "" };
  }
}

/** Stops any sound and invalidates every pending event and extraction. */
async function silence(): Promise<void> {
  generation++;
  utteranceAlive = false;
  voice.stop();
}

async function fail(state: PlayerState, error: PlayerError): Promise<void> {
  await commit({ ...state, status: "error", progress: 0, error });
}

/** Injects extraction into the tab. Returns null when Chrome refuses (chrome://, Web Store, PDF viewer). */
async function extractFromTab(tabId: number): Promise<ExtractedPage | null> {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["extraction/inject.js"] });
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const scope = globalThis as { __voiceExtract?: () => unknown };
        const extract = scope.__voiceExtract;
        delete scope.__voiceExtract;
        return extract ? extract() : null;
      },
    });
    return (result?.result as ExtractedPage | null | undefined) ?? null;
  } catch (error) {
    console.warn("Voice: extraction refused", error);
    return null;
  }
}

/** Index just after the last sentence end before `index` (0 if none). */
function sentenceStart(text: string, index: number): number {
  let start = 0;
  for (const match of text.slice(0, index).matchAll(SENTENCE_END)) start = match.index + 1;
  return start;
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
