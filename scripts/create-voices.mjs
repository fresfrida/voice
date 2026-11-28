// Dev only: create the 8 catalogue voices in the Owner's Inworld account (voice design, then
// publish), write each voice id into src/config/voices.ts, save previews for the Owner, then one
// synthesize check. Idempotent: entries that already have an inworldVoiceId are skipped.
// Reads INWORLD_API_KEY from .env.local by name; never prints it.
// Usage: node scripts/create-voices.mjs <preview-folder>
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const API = "https://api.inworld.ai";
const VOICES_FILE = "src/config/voices.ts";
const DESIGN_GAP_MS = 31_000; // design is limited to about 2 per minute
const outDir = process.argv[2];
if (!outDir) {
  console.error("usage: node scripts/create-voices.mjs <preview-folder>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const PREVIEW_TEXT = {
  fun: "Oh boy, oh boy! Today's news is here, and you will not believe what happened in the park this morning. Flowers everywhere, and everybody came out to play!",
  natural: "Hi everyone, welcome back. Today I want to tell you about the city park, which is full of flowers this week. So many families came out to enjoy a walk in the warm afternoon sun.",
};
const CHECK_TEXT = "今天的新闻：城市的公园里开满了花，很多人来散步。";

function readKey() {
  if (!existsSync(".env.local")) return "";
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*INWORLD_API_KEY\s*=\s*(.*)\s*$/);
    if (match) return match[1].replace(/^["']|["']$/g, "");
  }
  return "";
}
const key = readKey();
if (!key) {
  console.error("INWORLD_API_KEY is not set in .env.local");
  process.exit(1);
}

async function call(path, body, attempt = 1) {
  const response = await fetch(API + path, {
    method: "POST",
    headers: { Authorization: `Basic ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.status === 429 && attempt <= 5) {
    const wait = 15_000 * attempt;
    console.log(`  429 rate limited, retrying in ${wait / 1000}s`);
    await sleep(wait);
    return call(path, body, attempt + 1);
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${path} → HTTP ${response.status}: ${json.message ?? "no message"}`);
  return json;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Loads the catalogue from the TypeScript source (bundled for Node, so the list is not copied). */
async function loadVoices() {
  const outfile = "node_modules/.cache/voice/voices.mjs";
  mkdirSync("node_modules/.cache/voice", { recursive: true });
  await build({ entryPoints: [VOICES_FILE], outfile, bundle: true, format: "esm", platform: "node", logLevel: "warning" });
  return (await import(`${pathToFileURL(outfile).href}?${Date.now()}`)).VOICES;
}

function writeVoiceId(voiceKey, voiceId) {
  const source = readFileSync(VOICES_FILE, "utf8");
  const pattern = new RegExp(`(key: "${voiceKey}",[\\s\\S]*?inworldVoiceId: )""`);
  if (!pattern.test(source)) throw new Error(`could not find an empty inworldVoiceId for ${voiceKey}`);
  writeFileSync(VOICES_FILE, source.replace(pattern, `$1${JSON.stringify(voiceId)}`));
}

let designed = 0;
for (const voice of await loadVoices()) {
  if (voice.inworldVoiceId) {
    console.log(`${voice.key}: already ${voice.inworldVoiceId}, skipped`);
    continue;
  }
  if (designed > 0) await sleep(DESIGN_GAP_MS);
  designed++;
  const design = await call("/voices/v1/voices:design", {
    designPrompt: voice.designPrompt,
    previewText: PREVIEW_TEXT[voice.group],
    languageCode: "en-US",
    voiceDesignConfig: { numberOfSamples: 1 },
  });
  const preview = design.previewVoices?.[0];
  if (!preview?.voiceId) throw new Error(`${voice.key}: design returned no preview`);
  writeFileSync(join(outDir, `${voice.key}.wav`), Buffer.from(preview.previewAudio ?? "", "base64")); // previews come back as WAV
  const published = await call(`/voices/v1/voices/${encodeURIComponent(preview.voiceId)}:publish`, {
    displayName: `Voice ${voice.label}`,
    description: voice.designPrompt,
    tags: ["voice-hackathon"],
  });
  const voiceId = published.voiceId ?? preview.voiceId;
  writeVoiceId(voice.key, voiceId);
  console.log(`${voice.key}: ${voiceId} (preview saved)`);
}

const voices = await loadVoices();
const reporter = voices.find((voice) => voice.key === "podcaster-f");
const check = await call("/tts/v1/voice", {
  text: CHECK_TEXT,
  voiceId: reporter.inworldVoiceId,
  modelId: "inworld-tts-2",
  language: "zh-CN",
  audioConfig: { audioEncoding: "MP3", bitRate: 64000 },
  timestampType: "WORD",
});
writeFileSync(join(outDir, "check-zh.mp3"), Buffer.from(check.audioContent ?? "", "base64"));
console.log(`check-zh: ${reporter.inworldVoiceId}, processedCharactersCount ${check.usage?.processedCharactersCount}, words ${check.timestampInfo?.wordAlignment?.words?.length ?? "none"}`);
