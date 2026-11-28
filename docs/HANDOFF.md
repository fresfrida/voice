# Handoff: Voice (page reader)

## Purpose

Chrome MV3 extension: click the toolbar icon, the page's main text is read aloud in its own
language by ElevenLabs (a free Chrome voice during development). No popup. Hackathon build,
Sat 28 Nov 2026, 18:00 to 21:00 SGT. Spec in `docs/BUILD-PROMPT.md`, plan in
`plan/hackathon.md`.

## Architecture and data flow

See `docs/ARCHITECTURE.md`. Short version: icon click → service worker → inject extraction into
the tab → detect language (or the site's Read as choice) → voice provider (`chrome.tts` in
development, ElevenLabs TTS + offscreen playback at the end).

## Status

Brief 02 (2026-11-28): clicking the icon extracts the page's main text (Readability, injected
with `chrome.scripting`), detects zh/id/en (or the site's saved choice), and reads it with the
free `chrome.tts` voice. A second click stops it; unticking "Voice on", navigating or closing the
tab stops it too. Badge: "…" working, "中文"/"ID"/"EN" speaking, "?" unsupported, red "!" with a
reason. No Read as / Voice menus and no ElevenLabs yet. Audio is heard by the Owner, not the Coder.

## Commands

- Install: `npm install` (Node 24, npm 11). npm holds back esbuild's install script; it is not
  needed, the build works without it.
- Check and build: `npm run typecheck && npm run build`. The build writes `dist/` and reads
  `ELEVENLABS_API_KEY` from `.env.local` (prints one warning if it is missing; never the key).
- Load unpacked: Chrome > `chrome://extensions` > turn on Developer mode > Load unpacked > pick
  the repo's `dist/` folder. After each rebuild, press the reload arrow on the Voice card.
- Offline extraction check (dev only, no Chrome, no ElevenLabs):
  `node scripts/try-extract.mjs <url>` runs the real `extractMainText` and `detectLanguage` in
  jsdom and prints title, lang attribute, detected language, length, first 300 and last 120
  characters. jsdom has no layout, so the body fallback uses `textContent` there.
- Icon: `src/icons/icon.svg` is the source; the PNGs are drawn from the same geometry with
  ImageMagick (`magick`, dev-time only) and committed.

## Known risks

- The API key is inside the built extension: local personal demo only (see ARCHITECTURE.md).
- Extraction proven on named sites only.
- ElevenLabs budget: about 100k characters on the Owner's plan. Development uses the free
  voice; ElevenLabs is first exercised in brief 04.

## How to resume

Read this file, `plan/hackathon.md`, `docs/KANBAN.md`, then the newest brief in the Advisor's
artifacts folder.

## For a new Coder session

If the Coder session is lost, a new one starts from this section plus the newest
`brief-NN-<topic>.md` in `/Users/ff/Desktop/ProjectsAI/ProjectsHackathons/009-voiceAI/advisor`.
It does not re-read the whole codebase.

- Repo: `/Users/ff/Desktop/ProjectsAI/ProjectsHackathons/009-voiceAI/voice`, branch
  `event/voice`. Never commit to main; never force-push, reset or rebase. Read but never edit
  `CLAUDE.md`, `plan/` and `docs/` unless a brief says so.
- Where things are: icon, badge, tooltip and right-click menu in `src/background/`; badge
  colours and all user-facing text in `src/ui/tokens.ts`; types in `src/shared/types.ts`;
  config, flags and `VOICE_PROVIDER` in `src/config/`; voice providers in `src/voice/`.
- Keys: `ELEVENLABS_API_KEY` in `.env.local` (git-ignored, the Owner creates it). Never print,
  log or commit it. `dist/` is git-ignored because the bundle contains the key.
- Checks before every report: `npm run typecheck && npm run build`, then load `dist/` unpacked
  in Chrome and test on the named demo pages.
- Scratch, screenshots, audio samples, briefs and reports go in the artifacts folder above,
  never the repo. Briefs are `brief-NN-<topic>.md`; reports are `brief-NN-<topic>-report.md`.
- Last verified state: no commits yet.
