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

Brief 03 (2026-11-28): clicking the icon opens a popup player, stopped. Play extracts the text
a person sees on the page, detects zh/id/en (or uses the site's Language choice) and reads it
with the free `chrome.tts` voice; Pause/resume, Stop, progress, Language and the master switch
are in the player; Alt/Option+Shift+V plays or pauses. One `PlayerState` lives in the service
worker (saved in `storage.session`, pushed to the popup over a port). No right-click menu. No
ElevenLabs yet. Brief 04: tables and footnote markers are skipped, the player's status text
sits on one fixed line, and the Indonesian demo page is pinned in plan/hackathon.md. Brief 05:
Tamil and Malay added (Singapore's four official languages plus Indonesian), with Malay told
apart from Indonesian; Tamil and Malay demo pages pinned. Audio is heard by the Owner, not the Coder.

## Commands

- Install: `npm install` (Node 24, npm 11). npm holds back esbuild's install script; it is not
  needed, the build works without it.
- Check and build: `npm run typecheck && npm run build`. The build writes `dist/` and reads
  `ELEVENLABS_API_KEY` from `.env.local` (prints one warning if it is missing; never the key).
- Load unpacked: Chrome > `chrome://extensions` > turn on Developer mode > Load unpacked > pick
  the repo's `dist/` folder. After each rebuild, press the reload arrow on the Voice card.
- Extraction check in real Chrome (dev only, no ElevenLabs): `npm run build && node
  scripts/try-extract.mjs <url>` opens the URL in the installed Chrome, headless, with a
  throwaway profile (never the Owner's), runs the built `dist/extraction/inject.js` and the real
  `detectLanguage`, and prints title, lang attribute, method, detected language, length, first
  300 and last 120 characters.
- Popup screenshots: `npm run build && node scripts/popup-shots.mjs <folder>` opens
  `dist/popup/popup.html` in headless Chrome with a `chrome` stub (only in that script) and saves
  one PNG per player state. Save them outside the repo (the advisor folder).
- Shortcut: `chrome://extensions/shortcuts` lists "Play or pause reading this page"
  (Alt+Shift+V; Option+Shift+V on Mac).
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
