// Dev only: run the extension's own extraction and language detection on a URL, offline from Chrome.
// Usage: node scripts/try-extract.mjs <url>
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const url = process.argv[2];
if (!url) {
  console.error("usage: node scripts/try-extract.mjs <url>");
  process.exit(1);
}

// Bundle the real source for Node so this script never copies the logic.
const outfile = "node_modules/.cache/voice/try-extract.mjs";
mkdirSync("node_modules/.cache/voice", { recursive: true });
await build({
  stdin: {
    contents: `export { extractMainText } from "./src/extraction/extract";
export { detectLanguage } from "./src/language/detect";`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  outfile,
  bundle: true,
  format: "esm",
  platform: "node",
  logLevel: "warning",
});
const { extractMainText, detectLanguage } = await import(pathToFileURL(outfile).href);

const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh) voice-dev-check" } });
if (!response.ok) {
  console.error(`fetch failed: ${response.status} ${response.statusText}`);
  process.exit(1);
}
const dom = new JSDOM(await response.text(), { url });
const page = extractMainText(dom.window.document);
const language = detectLanguage(page.text, page.htmlLang);

console.log("title:    ", page.title);
console.log("htmlLang: ", page.htmlLang || "(none)");
console.log("language: ", language.code, language.sure ? "(sure)" : "(best guess)");
console.log("length:   ", page.text.length);
console.log("first 300:", page.text.slice(0, 300));
console.log("last 120: ", page.text.slice(-120));
