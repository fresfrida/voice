# Architecture: Voice (page reader)

Drafted by the Advisor on 2026-11-28 before any code. The Coder updates it where the build
differs, in the same commit as the change.

## What it is

A Chrome extension (Manifest V3), loaded unpacked for a local personal demo. Click the toolbar
icon and the page is read aloud at once, in its own language; click again to stop. There is no
popup. The extension extracts the page's main text, works out its language (or uses the user's
choice for that site) and reads it with ElevenLabs text-to-speech. No translation tonight.

While building and testing, a free stand-in voice (Chrome's built-in `chrome.tts`, using this
Mac's system voices) is used instead of ElevenLabs, so development costs no ElevenLabs
characters. One config value switches to ElevenLabs at the end.

## Where every piece runs

| Piece | Runs in | Notes |
|---|---|---|
| Toolbar icon, badge, tooltip | `chrome.action`, driven by the service worker | The icon is the only control. No popup, so `action.onClicked` fires. |
| Right-click menu on the icon | `chrome.contextMenus` (context `action`), driven by the service worker | Read as, Voice, Voice on (master switch). Max 6 top-level items. |
| Extraction | the active tab, injected on click with `chrome.scripting.executeScript` | Uses `activeTab`: only the tab the user clicked on. No "read all sites" permission. |
| Orchestration, language choice, voice call | the background service worker | The one place the pipeline steps are chained, and the one place that calls the network. |
| Audio, dev voice | `chrome.tts`, called from the service worker | Chrome plays it; no page or document needed. |
| Audio, ElevenLabs | an offscreen document (reason `AUDIO_PLAYBACK`) | See "Why offscreen" below. |
| Settings | `chrome.storage.local` | Master switch, language per site, voice per language. |
| Feature flags, voice provider | `src/config/`, compiled into the bundle | |
| Backend, database, background jobs | none | |
| Hosting | none | Loaded unpacked from `dist/`. |

### Why offscreen for ElevenLabs audio

- ElevenLabs returns MP3 bytes. The MV3 service worker has no DOM, so it cannot play them.
- A content script would play inside the page, subject to that site's autoplay policy and
  Content Security Policy, and it dies on navigation. It would behave differently per site.
- The offscreen document is Chrome's supported place for extension audio. Chrome allows one at a
  time per extension and closes an `AUDIO_PLAYBACK` document after 30 seconds without audio, so
  the service worker creates it on demand for each read (checking first with
  `chrome.runtime.getContexts`) and closes it on stop.
- An offscreen document only has the `chrome.runtime` API, so it receives everything it needs
  by message and never reads storage itself.

## Data flow: click the icon

1. `chrome.action.onClicked(tab)` in the service worker. If this tab is already being read:
   stop (see below) and end here.
2. Checks: master switch on and `HEAR` flag on. Otherwise badge "OFF", no network call.
3. Badge "…". Inject extraction into the tab. It returns `{ text, title, htmlLang, url }`,
   text capped at `MAX_CHARS` (1,500; 300 for the first ElevenLabs tests).
4. Language: the user's choice for this site if set, else `detectLanguage(text, htmlLang)`.
   Unsure but supported: read with the best guess (no question asked). Unsupported (for example
   Japanese): badge "?", tooltip says to pick a language from the right-click menu, no audio.
5. Voice: the user's voice for that language, else the default in `src/config/languages.ts`.
6. Speak through the active voice provider (`VOICE_PROVIDER`):
   - `browser`: `chrome.tts.speak(text, { lang, onEvent })`.
   - `elevenlabs`: fetch TTS with an `AbortController`, make sure the offscreen document exists,
     send it the audio as base64 (runtime messages are JSON, so raw bytes do not survive), and
     it plays.
7. Badge shows the language in its own script while speaking ("中文", "ID", "EN"); the provider's
   end or error event clears it or shows the error.

**Stop** (second click) and **master switch off**: abort any request in flight, `chrome.tts.stop()`,
tell the offscreen document to stop and close it, clear the badge. While the master switch is
off, every click is refused before any network call.

**Read as** (right-click): saves the language for this site's hostname, and if this tab is being
read, restarts it in that language. "Auto" clears the site's choice.

## Modules and boundaries

| Module | Interface | Knows about |
|---|---|---|
| `src/extraction/` | `extractMainText(doc): ExtractedPage` | the DOM only. `@mozilla/readability` on a clone of the document; falls back to `document.body.innerText` if Readability finds nothing. |
| `src/language/` | `detectLanguage(text, htmlLang): DetectedLanguage` | pure, no I/O |
| `src/voice/` | `VoiceProvider` with `speak(text, lang, voiceId, events)` and `stop()`; `browser.ts` (`chrome.tts`) and `elevenlabs.ts` | the only files that produce sound or call ElevenLabs |
| `src/offscreen/` | messages `play` / `stop` | MP3 playback only |
| `src/background/` | the orchestrator, icon state, right-click menu | chains the steps; checks flags and master switch |
| `src/config/` | `flags.ts`, `languages.ts` (the one language list, with voices), `constants.ts` (incl. `VOICE_PROVIDER`) | values only, no logic |
| `src/shared/` | typed messages, stored settings, settings helper | types and storage access |

Pipeline: **extract → language → [translate: future slot, `TRANSLATION` flag] → voice.**
Because the orchestrator is the only place the steps are chained, a future translation module
would slot in between language and voice without rewriting the other modules. That is the aim,
not a guarantee.

## Language detection

Supported tonight: `zh` (Mandarin), `id` (Indonesian), `en` (English).

1. Normalise the page's `lang` attribute: `zh`, `zh-CN`, `zh-Hans`, `zh-TW` → `zh`; `id`, `in`
   → `id`; `en-*` → `en`.
2. Check it against the text, because many sites keep a template `lang="en"` on non-English
   text: count Han, Kana and Latin characters. Any Kana → Japanese, unsupported tonight. Mostly
   Han → `zh`. Mostly Latin → compare common Indonesian words (yang, dan, di, ini, itu, untuk,
   dengan, dari, tidak, akan) with common English words.
3. If the attribute and the text disagree, the text wins.
4. The user's "Read as" choice for the site always wins over detection.

No language-detection API.

## External calls

Exactly one external service: **ElevenLabs**, and only when `VOICE_PROVIDER = "elevenlabs"`.
While it is `"browser"`, the extension makes no external calls at all.

- `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128`
  with headers `xi-api-key` and `Content-Type: application/json`, body
  `{ "text": "...", "model_id": "eleven_multilingual_v2" }`.
- ElevenLabs' docs say `language_code` is not supported for `eleven_multilingual_v2`. The model
  infers the language from the text; we choose a suitable voice per language.
- Manifest `host_permissions`: `https://api.elevenlabs.io/*`.

At development time only, a Node script calls `GET https://api.elevenlabs.io/v2/voices` to choose
the default voices. The extension does not list voices at runtime; the Voice menu comes from the
short list in `src/config/languages.ts`.

## Security: the API key

- The key lives in `.env.local` as `ELEVENLABS_API_KEY`. It is git-ignored, never hardcoded,
  never committed. The build injects it into the bundle.
- `dist/` is git-ignored too, because the built bundle contains the key.
- **A key inside an unpacked extension is NOT secret** from anyone who has the extension files
  (`dist/` or the installed folder). That is acceptable only because tonight's build is a local
  personal demo that is never shared or distributed.
- Known direction if it is ever distributed: move the key behind a small proxy or backend that
  holds it and rate-limits; the extension calls the proxy. Not built tonight.

## Feature flags

`src/config/flags.ts`:

| Flag | Tonight |
|---|---|
| `HEAR` | on: read the page aloud. The only feature built |
| `READ` | off, not implemented: pages shown in the user's language as they browse |
| `WRITE` | off, not implemented: type in the user's language, sent translated |
| `TRANSLATION` | off, not implemented: the engine slot between language and voice |

The names follow the product roadmap (`docs/ROADMAP-justbuildlah.md`). They map to the build
prompt's names: `LISTEN` → `HEAR`, `AUTO_TRANSLATE_BROWSE` → `READ`, `TRANSLATE_TYPING` →
`WRITE`; `TRANSLATION` stays.

A flag that is off means the feature is not built: no placeholder code.

The **master switch** is a runtime setting (`masterEnabled` in `chrome.storage.local`), shown as
the "Voice on" checkbox in the icon's right-click menu. Turning it off at once stops playback,
aborts requests in flight and blocks all further external calls until it is turned back on.

## Deploy-later flags

- As designed, this cannot be distributed: the key would ship inside the extension. Distribution
  needs the proxy above, plus a Chrome Web Store listing and a privacy policy.
- Extraction is proven on 1 to 2 named sites only. Wider site support is future work.
- Clicking the icon starts audio with no confirmation. Fine for a personal tool; a public
  version may want a first-run hint.

## Possible future direction (not planned for tonight)

The product roadmap is in `docs/ROADMAP-justbuildlah.md` (READ, HEAR, WRITE in the user's
language, Gemini as the translation engine, 5 Dec 2026). The Owner may also later want a
Listen surface for voice messages, for example uploading a Telegram or WhatsApp voice note;
not in the near pipeline. Nothing is built or flagged for either tonight. How tonight's pieces
line up:

| Roadmap need | Tonight | Carries over? |
|---|---|---|
| HEAR: listen to the page or a selection | Click the icon, page read in its original language | Yes: extraction, language and the voice provider interface. HEAR adds the translate step before voice |
| Translation engine between text and voice | Empty slot in the orchestrator, `TRANSLATION` flag off | Yes: Gemini fills the slot |
| Browser speech first, hosted TTS optional | `browser` provider (`chrome.tts`) and `elevenlabs` provider | Yes: the same switch |
| One config file for the language list | `src/config/languages.ts` | Yes: the list grows |
| Per-site or per-chat settings, set once | `languageBySite` in settings | Yes: same pattern for the outgoing language |
| Choose-once language popup | No popup | Changes the trigger: Chrome does not fire `action.onClicked` when the action has a popup, so one-click read moves (for example to a page right-click "Listen", a keyboard shortcut, or the popup itself) |
| No key in the bundle; keys on a backend proxy | Key in the bundle, local demo only | No: the proxy must be built first |
| Page translation with a MutationObserver, text nodes only | Not built | New work |
| Writing adapter | Not built | New work |

Event-rule risk: the JustBuildLah rules are not published yet. If they require all code to be
written during the event, reusing tonight's repo may not be allowed. Check the rules first.
