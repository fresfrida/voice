BUILD PROMPT: AI Voice Hackathon, tonight Sat Nov 28. Build block 6-9pm, submission 9pm. Chrome extension that reads a web page aloud in its original language, using ElevenLabs.

== THE GOAL, IN ONE LINE ==

A real Chrome extension (Manifest V3). User taps Listen. The extension extracts the page's main text, works out its language, and reads it aloud in that same language through ElevenLabs text-to-speech.

No translation tonight. Chinese page is read in Chinese, Indonesian page is read in Indonesian, English page in English.

== IN SCOPE TONIGHT ==

1. Extension foundation:
   - Manifest V3 Chrome extension, loads unpacked locally for this demo.
   - Popup with a Listen button and saved preferences (chrome.storage), so choices are made once and remembered.
   - New PRIVATE Git repo from the start, committed to as you go in small commits. Do not publish it or make it public; that needs my explicit approval.

2. Listen module:
   - Extract the page's main readable text (Readability-style: article body, not nav, ads or footer). Cap the length (e.g. first ~1,500 characters) so long pages can't sink the build.
   - Work out the text's language. Keep it simple: page lang attribute first, then heuristics if needed. Script detection alone is not reliable (Han characters also appear in Japanese, and Latin script covers many languages), so always give me a manual language override in the popup: when detection is wrong or unsure, I pick the page's language myself and that choice is used. No separate language-detection API.
   - Send the text to ElevenLabs TTS and play the returned audio. Note: an MV3 service worker cannot play DOM audio itself, so pick a playback context that actually works (e.g. offscreen document or content script) and say which you chose and why.

3. Prove it, don't promise it:
   - Demonstrate the full flow working on 1-2 real, named sites: one Chinese-language page (e.g. a Chinese news article) and one Indonesian-language page (e.g. an Indonesian news or government page).
   - Minimum bar: ONE site, ONE language, a short passage read aloud correctly. A second site or second language is a bonus, not part of the minimum.
   - At the end, state plainly which sites it works on. Never claim it works on every website.

== OUT OF SCOPE TONIGHT (do NOT build these) ==

- Translating pages into another language.
- Auto-translating pages as the user browses.
- Translating the user's outgoing typing.
- Wide site compatibility beyond the 1-2 proven sites.
- Any backend server, login, or account system.

These are future modules. Tonight leaves clean places to add them, nothing more.

== FEATURE SWITCHES (build this from the start) ==

Every capability sits behind its own feature flag with a kill switch, kept in one config module:
- LISTEN: ON tonight. This is the only feature on.
- TRANSLATION: OFF, not implemented. Flag exists, code does not. This is the slot a future translation module would fill, between extraction and voice.
- AUTO_TRANSLATE_BROWSE: OFF, not implemented. Flag exists, code does not.
- TRANSLATE_TYPING: OFF, not implemented. Flag exists, code does not.
- One master switch that immediately stops all audio playback and all external API calls, visible in the popup.

The point of a flag being off is that the feature is not built yet. Do not write placeholder implementations.

== ARCHITECTURE FIRST (before any code) ==

Write docs/ARCHITECTURE.md first, then code. In it:
1. Where every piece runs: popup UI, content script (extraction), background/service worker (API call), the chosen audio playback context, storage.
2. The modules and their boundaries: page extraction, language detection with manual override, voice (ElevenLabs), feature flags. Each behind a clear interface, with the aim that a future translation module slots between extraction and voice without rewriting tonight's modules (an aim, not a guarantee).
3. Every external call named up front (tonight there is exactly one: the ElevenLabs API).
4. Security honesty about the API key: it lives in a git-ignored config file, never hardcoded, never committed. State plainly in ARCHITECTURE.md that a key inside an unpacked extension is NOT secret from anyone who has the extension files. That is acceptable only because tonight's build is a local personal demo that is never shared or distributed. If this is ever distributed, the key must move behind a proxy or backend; record that as the known direction, but do NOT build any of it tonight.

== ELEVENLABS API (actual call to use) ==

Endpoint:
  POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128
  Headers: xi-api-key: <key>, Content-Type: application/json
  Body: { "text": "<text>", "model_id": "eleven_multilingual_v2" }

- eleven_multilingual_v2 supports both Chinese and Indonesian (29 languages). Use it; do not spend time comparing models.
- Get available voices with GET /v1/voices and pick one default voice per language (zh, id, en); store the mapping in the config module, overridable in the popup.
- Full reference if needed: https://elevenlabs.io/docs/api-reference/text-to-speech/convert
- Language support reference: https://elevenlabs.io/docs/help-center/other/what-languages-do-you-support
- Test the actual voices on real Chinese and Indonesian text EARLY, not at 8:30pm. Support on paper is not the same as sounding right.

== DEFINITION OF DONE ==

Reply DONE only when all of these are true, and list the proof for each:
1. Extension loads and the popup shows Listen, the manual language override and voice choice, and the master switch.
2. On the named Chinese page: tap Listen, hear the article's main text read in Mandarin.
3. On the named Indonesian page (if reached): tap Listen, hear it in Indonesian. If not reached, say so honestly.
4. Master switch stops audio and API calls.
5. Private repo pushed; ARCHITECTURE.md and HANDOFF.md present and accurate.
Otherwise reply PARTIAL with exactly what works, what doesn't, and what got in the way. Mark interim updates IN PROGRESS or BLOCKED so I always know where things stand.

== DEMO STORY (design the build so this is easy to show) ==

The judges' path is under 5 minutes. Persona: someone staring at a page in a language they read but can't easily listen to, eyes busy or tired. One tap, the page speaks. ElevenLabs is the irreplaceable core tech, so it must be visible in the first minute: name it in the pitch and, if cheap, label it in the UI ("read aloud by ElevenLabs"). Plan the build so a 2-minute narrated demo of the live flow is possible at 8:45pm even if the bonus items never landed.

== STANDING RULES ==

Admin and handoff:
- Before editing, briefly explain the current data flow, the smallest practical change planned, and any assumption that could change the implementation.
- Maintain docs/HANDOFF.md (purpose, architecture, data flow, commands, known risks, how to resume) and docs/DECISIONS.md (decision, date, reason, tradeoff). Keep them current as you go.
- Verify with the safest checks available, and for this build the real check is functional: load the extension and actually hear the output on the named test pages. A passing build is not proof; heard audio is.
- Report back: files changed, check results, what you verified live, follow-up risks or decisions needed.
- Commit freely in small commits on a feature branch. Merging to main is my call. Do not publish the repo or deploy anything public.
- Explain meaningful changes directly to me with real before-and-after code, why each was needed and how to read it. Small fix, short explanation. No hand-holding filler.

Coding practice:
- Smallest practical solution, clean enough to extend. SOLID only where it aids clarity; small focused components.
- UI, extraction, voice, validation and configuration kept separate; side effects (API calls, storage) out of presentational code.
- Reusable primitives for buttons and state views; visible loading/empty/error states.
- Typed interfaces for API payloads and stored settings; no hardcoded business rules in components (constants and config live in shared modules).
- No heavy abstraction without real duplication to remove. Clear names over clever abstractions; split files that grow.
