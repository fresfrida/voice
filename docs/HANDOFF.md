# Handoff: Voice (page reader)

**Updated 2026-11-28 20:05 SGT for a new Advisor and Coder on another account.**
- Code: branch `event/voice` at `d610e58` (verified by the Advisor in a clean clone: typecheck,
  build, `npm audit` 0, no secrets tracked, key absent from git history).
- Voices now: Fun = Scary, Robot (machine effect), Rapper; Natural = Podcaster F, Girlfriend,
  Podcaster M, Boyfriend. Kids removed. Owner heard all voices working in Chrome.
- Open problem (Owner): switching voice is not instant and is confusing. Next Coder prompt:
  `docs/NEXT-BRIEF.md` (brief 10, also applies the Owner's picks: Podcaster F sample 2,
  Podcaster M sample 3, Rapper sample 3, Girlfriend/Boyfriend sample 1). Not started.
- Then: Owner approves `docs/FREEZE-DRAFTS.md` (README, pitch, PR text, all TENTATIVE); a video
  guide for the video agent is still to be written (Owner asked; not done); Blocker check; PR
  `event/voice` → `main` only on the Owner's yes. Old unused Inworld voices: delete only on yes.
- Resume elsewhere: clone the private repo, `git switch event/voice`, create `.env.local` with
  `INWORLD_API_KEY=<key as the Inworld Portal shows it>` (write access needed only for
  `scripts/create-voices.mjs`), `npm install && npm run build`, load `dist/` unpacked, press ↻
  after every build. Briefs 01-10, reports, previews and screenshots are in the Advisor's
  artifacts folder on the original Mac: `/Users/ff/Desktop/ProjectsAI/ProjectsHackathons/009-voiceAI/advisor`.
- The sections below are older; where they disagree with this block, this block wins:
  the key is `INWORLD_API_KEY` (not ElevenLabs), and there is no right-click menu.

## Purpose

Chrome MV3 extension: click the toolbar icon, the page's main text is read aloud in its own
language by an Inworld voice the user picks (a free Chrome voice during development), from a
small popup player. Hackathon build,
Sat 28 Nov 2026, 18:00 to 21:00 SGT. Spec in `docs/BUILD-PROMPT.md`, plan in
`plan/hackathon.md`.

## Architecture and data flow

See `docs/ARCHITECTURE.md`. Short version: icon click → service worker → inject extraction into
the tab → detect language (or the site's Read as choice) → voice provider (`chrome.tts` in
development, Inworld TTS + offscreen playback for the demo).

## Status

Brief 03 (2026-11-28): clicking the icon opens a popup player, stopped. Play extracts the text
a person sees on the page, detects zh/id/en (or uses the site's Language choice) and reads it
with the free `chrome.tts` voice; Pause/resume, Stop, progress, Language and the master switch
are in the player; Alt/Option+Shift+V plays or pauses. One `PlayerState` lives in the service
worker (saved in `storage.session`, pushed to the popup over a port). No right-click menu.
Brief 04: tables and footnote markers are skipped, the player's status text
sits on one fixed line, and the Indonesian demo page is pinned in plan/hackathon.md. Brief 05:
Tamil and Malay added (Singapore's four official languages plus Indonesian), with Malay told
apart from Indonesian; Tamil and Malay demo pages pinned. Brief 06: ElevenLabs
removed; Inworld provider with offscreen playback (pause/resume, resume after the document
closes, restart from the sentence after a worker restart, voice and language changes mid-read);
voice picker with 8 voices (`src/config/voices.ts`), all designed and published in the Owner's
Inworld workspace (ids in `voices.ts`, previews in the advisor folder). `VOICE_PROVIDER` is
`"inworld"`; set it to `"browser"` to build and test for free. Brief 07: Bouncy and Robot
redesigned, Scary and Rapper replace Grumpy and Pup (3 samples each, sample 1 in use), Robot
plays through a machine effect, and a speed control (0.5×–2×) sits under the transport.
Brief 08: Owner's picks locked (Scary sample 2; Rapper and Robot sample 1); Bouncy replaced by
Kids (system voice Abby + chorus); brief 09 removed Kids again (old `kids`/`bouncy-toon`
choices fall back to the default voice). Gentle F/M replaced by Girlfriend/Boyfriend (`sweet-f`,
`sweet-m`; old choices map to them). Brief 09: Podcasters redesigned as radio DJs and Rapper
as hip-hop (3 samples each, sample 1 in use); Inworld audio is synthesized and played in
sentence chunks (first audio after one sentence; voice and language switch at the next
sentence with no stop; 30-chunk cache; hover prefetch). `CHUNKED_PLAYBACK = false` in
`constants.ts` reverts to whole-text synthesis.
Audio is heard by the Owner, not the Coder.

## Commands

- Install: `npm install` (Node 24, npm 11). npm holds back esbuild's install script; it is not
  needed, the build works without it.
- Check and build: `npm run typecheck && npm run build`. The build writes `dist/` and reads
  `INWORLD_API_KEY` from `.env.local` (prints one warning if it is missing; never the key).
- Load unpacked: Chrome > `chrome://extensions` > turn on Developer mode > Load unpacked > pick
  the repo's `dist/` folder. After each rebuild, press the reload arrow on the Voice card.
- Extraction check in real Chrome (dev only, no TTS call): `npm run build && node
  scripts/try-extract.mjs <url>` opens the URL in the installed Chrome, headless, with a
  throwaway profile (never the Owner's), runs the built `dist/extraction/inject.js` and the real
  `detectLanguage`, and prints title, lang attribute, method, detected language, length, first
  300 and last 120 characters.
- Popup screenshots: `npm run build && node scripts/popup-shots.mjs <folder>` opens
  `dist/popup/popup.html` in headless Chrome with a `chrome` stub (only in that script) and saves
  one PNG per player state. Save them outside the repo (the advisor folder).
- Shortcut: `chrome://extensions/shortcuts` lists "Play or pause reading this page"
  (Alt+Shift+V; Option+Shift+V on Mac).
- Create the 8 Inworld voices (once; needs an `INWORLD_API_KEY` with write access to voices):
  `node scripts/create-voices.mjs <preview-folder>` designs each voice from its `designPrompt`,
  publishes the first preview, writes the id into `src/config/voices.ts`, saves each preview MP3,
  then runs one zh-CN synthesize check (`check-zh.mp3`). Idempotent; waits 31 s between designs.
- Robot effect listening check: `node scripts/robot-effect-check.mjs <robot.wav> <out.wav> 10`
  renders a sample through the real effect offline in headless Chrome (throwaway profile).
- Latency check: `node scripts/latency-check.mjs <folder>` times one Mandarin sentence on
  `inworld-tts-2` and `inworld-tts-2-flash` (3 runs each) and saves `flash-check.mp3`.
- Switch the voice: `VOICE_PROVIDER` in `src/config/constants.ts` (`"browser"` free,
  `"inworld"` paid), then `npm run build` and ↻ on the extension card.
- Icon: `src/icons/icon.svg` is the source; the PNGs are drawn from the same geometry with
  ImageMagick (`magick`, dev-time only) and committed.

## Known risks

- The API key is inside the built extension: local personal demo only (see ARCHITECTURE.md).
- Extraction proven on named sites only.
- Inworld characters are billed per read (up to 1,500 each); development uses the free voice.
- The Inworld key must have write access to voices to run `create-voices.mjs`.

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
- Where things are: player state, orchestration and badge in `src/background/`; popup in `src/popup/`; badge
  colours and all user-facing text in `src/ui/tokens.ts`; types in `src/shared/types.ts`;
  config, flags and `VOICE_PROVIDER` in `src/config/`; voice providers in `src/voice/`.
- Keys: `INWORLD_API_KEY` in `.env.local` (git-ignored, the Owner creates it). Never print,
  log or commit it. `dist/` is git-ignored because the bundle contains the key.
- Checks before every report: `npm run typecheck && npm run build`, then load `dist/` unpacked
  in Chrome and test on the named demo pages.
- Scratch, screenshots, audio samples, briefs and reports go in the artifacts folder above,
  never the repo. Briefs are `brief-NN-<topic>.md`; reports are `brief-NN-<topic>-report.md`.
- Last verified state: `d610e58` (clean clone: typecheck, build, audit 0; Coder checks 19/19, 22/22, 24/24). Next brief: `docs/NEXT-BRIEF.md`.
