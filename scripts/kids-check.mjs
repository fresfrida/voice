// Dev only: the Owner's comparison for the Kids voice.
// 1. kids-chorus-check.wav: one Mandarin line with Inworld system voice Abby, rendered offline
//    through the real chorus effect (src/offscreen/kids-effect.ts) in headless Chrome.
// 2. kids-layered-check.wav: the same line with Abby, Archie and Poppy, mixed dry, start aligned.
// Reads INWORLD_API_KEY from .env.local by name; never prints it.
// Usage: node scripts/kids-check.mjs <output-folder>
import { build } from "esbuild";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LINE = "今天的新闻：城市的公园里开满了花，很多家庭带着孩子来散步。孩子们在草地上奔跑，笑声传遍了整个公园。老师说，春天是读书和学习的好时节。";
const KIDS = ["Abby", "Archie", "Poppy"];
const LAYER_GAIN = 0.33; // three takes summed below full scale
const outDir = process.argv[2];
if (!outDir) {
  console.error("usage: node scripts/kids-check.mjs <output-folder>");
  process.exit(1);
}

const key = (readFileSync(".env.local", "utf8").match(/^\s*INWORLD_API_KEY\s*=\s*(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
if (!key) {
  console.error("INWORLD_API_KEY is not set in .env.local");
  process.exit(1);
}

async function synthesize(voiceId) {
  const response = await fetch("https://api.inworld.ai/tts/v1/voice", {
    method: "POST",
    headers: { Authorization: `Basic ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: LINE, voiceId, modelId: "inworld-tts-2", language: "zh-CN", audioConfig: { audioEncoding: "MP3", bitRate: 64000 } }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${voiceId}: HTTP ${response.status}: ${json.message ?? "no message"}`);
  console.log(`${voiceId}: ${json.usage?.processedCharactersCount} characters`);
  return json.audioContent;
}

const takes = [];
for (const voice of KIDS) takes.push(await synthesize(voice));

const effect = (await build({ entryPoints: ["src/offscreen/kids-effect.ts"], bundle: true, format: "iife", globalName: "KidsEffect", write: false, logLevel: "warning" })).outputFiles[0].text;

const profile = mkdtempSync(join(tmpdir(), "voice-kids-"));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile });
try {
  const page = await browser.newPage();
  await page.evaluate(effect);
  const [chorus, layered] = await page.evaluate(async (mp3s, layerGain) => {
    const decoder = new AudioContext();
    const buffers = await Promise.all(mp3s.map((b64) => decoder.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer)));
    const rate = buffers[0].sampleRate;

    async function render(length, wire) {
      const offline = new OfflineAudioContext(2, length, rate);
      wire(offline);
      return offline.startRendering();
    }
    const chorusBuffer = await render(buffers[0].length + Math.round(0.1 * rate), (ctx) => {
      const source = ctx.createBufferSource();
      source.buffer = buffers[0];
      KidsEffect.connectKidsEffect(ctx, source, ctx.destination);
      source.start();
    });
    const layeredBuffer = await render(Math.max(...buffers.map((b) => b.length)), (ctx) => {
      for (const buffer of buffers) {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = layerGain;
        source.connect(gain).connect(ctx.destination);
        source.start(0);
      }
    });

    function wav(buffer) {
      const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
      const frames = buffer.length;
      const view = new DataView(new ArrayBuffer(44 + frames * 4));
      const text = (o, s) => [...s].forEach((ch, i) => view.setUint8(o + i, ch.charCodeAt(0)));
      text(0, "RIFF"); view.setUint32(4, 36 + frames * 4, true); text(8, "WAVE"); text(12, "fmt ");
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
      view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * 4, true);
      view.setUint16(32, 4, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, frames * 4, true);
      for (let i = 0; i < frames; i++) {
        for (let c = 0; c < 2; c++) view.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, channels[c][i])) * 0x7fff, true);
      }
      let binary = "";
      const bytes = new Uint8Array(view.buffer);
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(binary);
    }
    return [wav(chorusBuffer), wav(layeredBuffer)];
  }, takes, LAYER_GAIN);
  writeFileSync(join(outDir, "kids-chorus-check.wav"), Buffer.from(chorus, "base64"));
  writeFileSync(join(outDir, "kids-layered-check.wav"), Buffer.from(layered, "base64"));
  console.log("saved kids-chorus-check.wav and kids-layered-check.wav");
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
