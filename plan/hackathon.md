# Hackathon plan: Voice (page reader)

AI Voice Hackathon, Sat 28 Nov 2026. Build block 18:00 to 21:00 SGT, submission 21:00.
Type: fast, solo. Branching: light (`event/voice` from `main`, one PR into main at the end).
Spec: `docs/BUILD-PROMPT.md` (the Owner's build prompt, verbatim). Changes the Owner made since
are in `docs/DECISIONS.md` rows 8 to 10: no popup, best-guess language, free dev voice.

## Pitch (TENTATIVE)

One click, the page speaks, in its own language, voiced by Inworld. (TENTATIVE)
For someone reading a page in a language they read but can't easily listen to, with eyes busy
or tired.

## Demo script (under 2 minutes, narrated, live)

1. Open the BBC 中文 article. Click the Voice icon: the player opens, stopped. Press Play: badge
   "中文", the article is read in Mandarin by an Inworld voice; the footer says "read aloud by
   Inworld · Podcaster F".
2. Tap Robot (Fun row) while it reads: it continues from the current sentence in Robot, with
   the machine effect. Tap 2× then 0.5×: the speed changes instantly. Try Scary or Rapper.
3. Pause, then Play: it picks up where it paused.
4. Switch Voice Off: silent at once, badge "OFF", no further API calls.
5. Bonus: the Tamil, Malay or Indonesian page, same Play, that language's audio.
6. Bonus: Language select to show the override.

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
Chrome MV3, loaded unpacked from `dist/`. Dev voice: `chrome.tts`. Inworld audio: offscreen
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
| 20:10 to 20:35 | Tamil and Malay (05); Inworld voices, offscreen playback, voice picker (06) | 05, 06 |
| 20:35 to 21:00 | Freeze: fixes only, HANDOFF and README, push, Blocker check, rehearse at 20:45, PR into main | |

Check-ins every 30 minutes. Checks: typecheck + build, then the real check: load unpacked and
hear the audio on the named pages.

**Fallback if Inworld fails by 20:30:** demo on the free voice, say so plainly, and never
claim Inworld in the footer or pitch for that run (the footer follows `VOICE_PROVIDER`).

## Demo pages (pick exact articles at 18:00, news rolls)

- Chinese: https://www.bbc.com/zhongwen/articles/c38x04eppnpdo/simp (BBC News 中文, 19 Nov 2026, extraction checked with `scripts/try-extract.mjs`)
- Indonesian: https://www.antaranews.com/berita/5876855/menyusuri-denyut-seni-abadi-di-omah-koleksi-didik-nini-thowok (ANTARA, arts and culture; extraction checked with `scripts/try-extract.mjs`, id (sure), about 1,480 characters; an ad "Temukan lebih banyak" line sometimes appears near the end. Kompas.com blocks headless Chrome (403); detik.com always has the ad label "SCROLL TO CONTINUE WITH CONTENT")
- Tamil: https://www.tamilmurasu.com.sg/community/short-plays-made-audience-laugh-and-think (Tamil Murasu, short plays event; ta (sure) although the page says lang="en", 1,465 characters)
- Malay: https://www.beritaharian.sg/gaya-hidup/belajar-mengenai-wang-sambil-bermain-di-muzium-kanak-kanak (Berita Harian, children's museum exhibition; ms (sure), but only the 291-character free lede: the rest needs a sign-in. bharian.com.my returned 403; bernama.com did not respond)

## Budget

Inworld: characters billed per synthesize request. Development uses the free voice; brief 06
used 24 characters for the zh check. Each demo read is up to 1,500 characters, and a voice
change or a resume after a worker restart re-synthesizes the rest of the text.
