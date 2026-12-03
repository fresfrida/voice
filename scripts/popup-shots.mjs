// Dev only: screenshot the built popup (dist/popup/popup.html) in each player state, in headless
// Chrome with a throwaway profile. A small `chrome` stub feeds each PlayerState; it lives only here.
// Usage: npm run build && node scripts/popup-shots.mjs <output-folder>
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const outDir = process.argv[2];
if (!outDir) {
  console.error("usage: node scripts/popup-shots.mjs <output-folder>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const base = {
  tabId: 1,
  title: "中美俄“三巨头”峰会结束：涉及乌克兰、伊朗议题，发表和平宣言承诺核对话",
  hostname: "www.bbc.com",
  language: "zh",
  languageChosenBy: "detected",
  progress: 0,
  voiceKey: "podcaster-f",
  speed: 1,
};
const STATES = {
  ready: { ...base, status: "idle", language: null },
  working: { ...base, status: "working", language: null, progress: null },
  playing: { ...base, status: "playing", progress: 0.42 },
  paused: { ...base, status: "paused", progress: 0.42 },
  ended: { ...base, status: "ended", progress: 1 },
  error: { ...base, status: "error", error: { kind: "speechFailed", detail: "voice not found" } },
  "cannot-read": { ...base, status: "error", title: "Extensions", hostname: "", language: null, error: { kind: "cannotRead" } },
  off: { ...base, status: "off", language: null },
  "site-choice": { ...base, status: "playing", progress: 0.1, language: "en", languageChosenBy: "site" },
  "playing-robot": { ...base, status: "playing", progress: 0.42, voiceKey: "robot", speed: 1.5 },
  switching: { ...base, status: "playing", progress: 0.3, voiceKey: "robot", pendingVoice: "robot" },
  "switch-failed": { ...base, status: "playing", progress: 0.35, notice: "switchFailed" },
  "playing-standard": { ...base, status: "playing", progress: 0.42, voiceKey: "standard" },
  "no-free-voice": { ...base, status: "error", progress: 0, language: "ta", voiceKey: "standard", error: { kind: "noFreeVoice" } },
};

function installStub(state) {
  const listeners = [];
  window.chrome = {
    tabs: { query: async () => [{ id: state.tabId }] },
    runtime: {
      connect: () => ({
        onMessage: { addListener: (fn) => listeners.push(fn) },
        onDisconnect: { addListener: () => {} },
        postMessage: (command) => {
          if (command.type === "getState") setTimeout(() => listeners.forEach((fn) => fn({ type: "state", state })));
        },
      }),
    },
  };
}

const profile = mkdtempSync(join(tmpdir(), "voice-shots-"));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile, args: ["--no-first-run"] });
try {
  const url = pathToFileURL(resolve("dist/popup/popup.html")).href;
  for (const [name, state] of Object.entries(STATES)) {
    const page = await browser.newPage();
    await page.setViewport({ width: 360, height: 700, deviceScaleFactor: 2 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.evaluateOnNewDocument(installStub, state);
    await page.goto(url);
    await page.waitForSelector("#app:not([hidden])");
    const body = await page.$("body");
    const file = join(outDir, `03-popup-${name}.png`);
    await body.screenshot({ path: file });
    console.log("saved", file);
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
