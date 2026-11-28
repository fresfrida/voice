// Bundles the extension into dist/. Reads INWORLD_API_KEY from .env.local (never printed).
import { build } from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";

const ENV_FILE = ".env.local";

function readApiKey() {
  if (!existsSync(ENV_FILE)) return "";
  for (const line of readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*INWORLD_API_KEY\s*=\s*(.*)\s*$/);
    if (match) return match[1].replace(/^["']|["']$/g, "");
  }
  return "";
}

const apiKey = readApiKey();
if (!apiKey) console.warn("warning: INWORLD_API_KEY not set in .env.local; the Inworld voice will not work.");

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

await build({
  entryPoints: { "background/service-worker": "src/background/service-worker.ts" },
  outdir: "dist",
  bundle: true,
  format: "esm",
  target: "chrome120",
  define: { __INWORLD_API_KEY__: JSON.stringify(apiKey) },
  logLevel: "warning",
});

// Injected into the clicked tab with chrome.scripting.executeScript: a classic script, not a module.
await build({
  entryPoints: { "extraction/inject": "src/extraction/inject.ts" },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: "chrome120",
  logLevel: "warning",
});

// Popup player: a classic script (also loads from file:// for the screenshot check) and one CSS file.
await build({
  entryPoints: { "popup/popup": "src/popup/popup.ts" },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: "chrome120",
  logLevel: "warning",
});
await build({
  entryPoints: { "popup/popup": "src/popup/popup.css" },
  outdir: "dist",
  bundle: true,
  logLevel: "warning",
});

// Offscreen audio player for the Inworld voice.
await build({
  entryPoints: { "offscreen/offscreen": "src/offscreen/offscreen.ts" },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: "chrome120",
  logLevel: "warning",
});

cpSync("src/popup/popup.html", "dist/popup/popup.html");
cpSync("src/offscreen/offscreen.html", "dist/offscreen/offscreen.html");
cpSync("src/manifest.json", "dist/manifest.json");
cpSync("src/icons", "dist/icons", { recursive: true, filter: (src) => !src.endsWith(".svg") });
console.log("built dist/");
