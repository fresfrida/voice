// The one place the pipeline steps are chained: extract → language → [translate: future] → voice.
import { FLAGS } from "../config/flags";
import type { SupportedLanguage } from "../config/languages";
import { detectLanguage } from "../language/detect";
import { getSettings } from "../shared/settings";
import type { DetectedLanguage, ExtractedPage } from "../shared/types";
import { ERROR_REASONS } from "../ui/tokens";
import * as voice from "../voice/browser";
import { globalLook, setIconState } from "./icon-state";

/** The tab being read, or null. chrome.tts is global, so only one tab reads at a time. */
let readingTabId: number | null = null;
/** Bumped on every start and stop, so late events from a stopped read are ignored. */
let readGeneration = 0;

export async function toggleRead(tab: chrome.tabs.Tab): Promise<void> {
  const tabId = tab.id;
  if (tabId === undefined) return;
  if (readingTabId === tabId) {
    await stopReading();
    return;
  }
  await stopReading();

  const settings = await getSettings();
  if (!FLAGS.HEAR || !settings.masterEnabled) {
    await setIconState(tabId, { kind: "off" });
    return;
  }

  const generation = ++readGeneration;
  readingTabId = tabId;
  await setIconState(tabId, { kind: "working" });

  const page = await extractFromTab(tabId);
  if (generation !== readGeneration) return; // stopped while extracting
  if (page === null) return fail(tabId, ERROR_REASONS.cannotRead);
  if (!page.text) return fail(tabId, ERROR_REASONS.noText);

  const language = chooseLanguage(page, settings.languageBySite);
  if (language.code === "unsupported") {
    readingTabId = null;
    await setIconState(tabId, { kind: "unknownLanguage" });
    return;
  }
  const code = language.code;

  // Future translate step goes here (FLAGS.TRANSLATION); not built.

  voice.speak(page.text, code, {
    onStart: () => {
      if (generation === readGeneration) void setIconState(tabId, { kind: "speaking", language: code });
    },
    onEnd: () => {
      if (generation === readGeneration) void finish(tabId);
    },
    onError: (message) => {
      if (generation === readGeneration) void fail(tabId, `${ERROR_REASONS.speechFailed} (${message})`);
    },
  });
}

/** Stops any read in progress and puts that tab back to the global look. */
export async function stopReading(): Promise<void> {
  readGeneration++;
  voice.stop();
  const tabId = readingTabId;
  readingTabId = null;
  if (tabId !== null) await restoreLook(tabId);
}

/** Stops only if this tab is the one being read (navigation, tab closed). */
export async function stopIfReading(tabId: number): Promise<void> {
  if (readingTabId === tabId) await stopReading();
}

function chooseLanguage(page: ExtractedPage, languageBySite: Record<string, SupportedLanguage>): DetectedLanguage {
  const hostname = safeHostname(page.url);
  const chosen = hostname ? languageBySite[hostname] : undefined;
  if (chosen) return { code: chosen, sure: true };
  return detectLanguage(page.text, page.htmlLang);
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

async function finish(tabId: number): Promise<void> {
  readingTabId = null;
  await restoreLook(tabId);
}

async function fail(tabId: number, reason: string): Promise<void> {
  readingTabId = null;
  await setIconState(tabId, { kind: "error", reason });
}

async function restoreLook(tabId: number): Promise<void> {
  const { masterEnabled } = await getSettings();
  try {
    await setIconState(tabId, globalLook(masterEnabled));
  } catch {
    // The tab was closed; nothing to restore.
  }
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
