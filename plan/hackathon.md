# Hackathon plan: Voice (page reader)

AI Voice Hackathon, Sat 28 Nov 2026. Build block 18:00 to 21:00 SGT, submission 21:00.
Type: fast, solo. Branching: light (`event/voice` from `main`, one PR into main at the end).
Spec: `docs/BUILD-PROMPT.md` (the Owner's build prompt, verbatim). Changes the Owner made since
are in `docs/DECISIONS.md` rows 8 to 10: no popup, best-guess language, free dev voice.

## Pitch (TENTATIVE)

One click, the page speaks, in its own language, voiced by ElevenLabs.
For someone reading a page in a language they read but can't easily listen to, with eyes busy
or tired.

## Demo script (under 2 minutes, narrated, live)

1. Open a named Chinese news article. Click the Voice icon: the badge turns "中文" and the
   article body is read in Mandarin by ElevenLabs. Hover the icon: "read aloud by ElevenLabs".
2. Click the icon again: it stops at once.
3. Right-click > untick "Voice on": badge "OFF"; clicking does nothing, no API calls.
4. Bonus: a named Indonesian page, same one click, Indonesian audio.
5. Bonus: right-click > Read as, to show the override.

Minimum bar: step 1 on ONE site. Everything after that is a bonus.

## Easiest first try

For the Owner's demo: open page, click icon = 2 steps.
For a judge trying it themselves: not tonight (load unpacked + own key). If the project
continues, the smooth path is a Chrome Web Store install with the key behind our own proxy:
install, open page, click.

## Design direction

In `docs/DESIGN.md`. No popup: the icon, its badge, tooltip and right-click menu are the whole UI.
Signature element: the badge shows the language in its own script while speaking.

## Stack and host

TypeScript, esbuild bundle, no UI framework, `@mozilla/readability` for extraction.
Chrome MV3, loaded unpacked from `dist/`. Dev voice: `chrome.tts`. ElevenLabs audio: offscreen
document. Nothing deployed, no backend. Architecture in `docs/ARCHITECTURE.md`.

## Cut list (not tonight)

Popup (may return later for Telegram or WhatsApp voice messages; not in the near pipeline),
translation of any kind (flags exist, code does not), auto-translate while browsing,
translating typing, sites beyond the 1 to 2 proven ones, backend or proxy, login, pause/resume
(stop only), word highlighting, streaming audio, runtime voice listing.

## Timeline (SGT)

| Time | Goal | Brief |
|---|---|---|
| 18:00 to 18:20 | First commit on main, event branch, scaffold builds and loads, icon, flags, config, menu skeleton; `chrome.tts` speaks a test line | 01 |
| 18:20 to 19:20 | Click to read on the Chinese page with the free voice: extract, detect, speak; click to stop; badge and tooltip states; master switch | 02 |
| 19:20 | Scope check (50%). Re-cut if the Chinese page is not reading | |
| 19:20 to 19:50 | Popup player (play, pause, stop, progress, language, master switch) and visible-text extraction | 03 |
| 19:50 to 20:10 | Indonesian page | 04 |
| 20:10 to 20:35 | ElevenLabs on: voice list, offscreen playback; first test at 300 characters, then 1,500 for the demo | 05 |
| 20:35 to 21:00 | Freeze: fixes only, HANDOFF and README, push, Blocker check, rehearse at 20:45, PR into main | |

Check-ins every 30 minutes. Checks: typecheck + build, then the real check: load unpacked and
hear the audio on the named pages.

**Fallback if ElevenLabs fails by 20:30:** demo on the free voice, say so plainly, and never
claim ElevenLabs in the tooltip or pitch for that run.

## Demo pages (pick exact articles at 18:00, news rolls)

- Chinese: https://www.bbc.com/zhongwen/articles/c38x04eppnpdo/simp (BBC News 中文, 19 Nov 2026, extraction checked with `scripts/try-extract.mjs`)
- Indonesian: https://www.antaranews.com/berita/5876855/menyusuri-denyut-seni-abadi-di-omah-koleksi-didik-nini-thowok (ANTARA, arts and culture; extraction checked with `scripts/try-extract.mjs`, id (sure), about 1,480 characters; an ad "Temukan lebih banyak" line sometimes appears near the end. Kompas.com blocks headless Chrome (403); detik.com always has the ad label "SCROLL TO CONTINUE WITH CONTENT")
- Tamil: https://www.tamilmurasu.com.sg/community/short-plays-made-audience-laugh-and-think (Tamil Murasu, short plays event; ta (sure) although the page says lang="en", 1,465 characters)
- Malay: https://www.beritaharian.sg/gaya-hidup/belajar-mengenai-wang-sambil-bermain-di-muzium-kanak-kanak (Berita Harian, children's museum exhibition; ms (sure), but only the 291-character free lede: the rest needs a sign-in. bharian.com.my returned 403; bernama.com did not respond)

## Budget

ElevenLabs plan: about 100k characters (Owner). Development uses 0 (free voice). Brief 04:
a few 300-character tests, then the demo runs at 1,500 per read. Expect under 10k in total.
