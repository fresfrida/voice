# Roadmap: future features of the product (Owner's text, verbatim, 2026-11-28)

Not part of tonight's build. Recorded so tonight's architecture leaves clean places for it.
How tonight's design lines up with it: `docs/ARCHITECTURE.md`, "Possible future direction".

---

JUSTBUILDLAH: "USE THE WEB IN YOUR LANGUAGE" CHROME EXTENSION
Builder: Claude Code (default, label only). Event: JustBuildLah with Gemini 4 for Everyone, Technical Developers track, Sat 5 Dec 2026, one day of build time. The event is built around Google's Gemini model. This design uses Gemini as its translation engine. The organisers' exact rules are not yet published, so do not assume any other requirement. Other tools (e.g. ElevenLabs) are optional.

=== WHAT WE ARE BUILDING ===
A Chrome extension (Manifest V3). The user chooses their language once. After that:
1. READ: web pages are shown to them in that language automatically as they browse. No repeated "translate this page?" prompts.
2. HEAR: they can tap to listen to the page or a selection in that language. Reading is the default, listening is optional.
3. WRITE: they type in their own language in the site's normal text box. Underneath, it is translated into the language the site or recipient expects. They still press the site's own Send or Submit button. No copying between apps.
   The outgoing target language cannot be guessed from the page or UI language. It must be a known setting per site or per chat, configured once (for example "this chat: English"). If none is set, do not translate that field; ask once, quietly. Never translate every field silently. Leave names, email addresses, URLs, code, numbers and form identifiers (IDs, order numbers, usernames) untouched.
Core feel: "the web already speaks my language." Choose language, read or hear, write. That is all. Do NOT add review boxes, approval steps, wizards, side panels full of options, or extra screens. Less effort from the user is the whole point.

"Nothing gets changed" means: we never edit the website's files or server. Only the user's own view changes, locally, in their browser. Preserve the site's layout, buttons and normal behaviour as far as possible. Translated text can be longer or shorter, so identical layout is a design goal, not a guarantee.
Safe page handling: keep the original text of every node we change so the user can restore it exactly. Do not replace elements, only text content, so form state, focus and the site's event listeners survive. Guard against feedback loops: mark nodes we translated, ignore our own DOM mutations in the MutationObserver, never re-translate already-translated text, and debounce. The page-translation pass must not touch input values, scripts or style elements. Only the separate writing adapter (Stage 4) may change an input's value, and only for supported fields, using the safe way for that editor (native value setter plus input and change events for plain inputs, so the site's own state and validation see it).

=== HONEST LIMITS (design for these, do not hide them) ===
- Sites differ. Single-page apps re-render constantly, some use shadow DOM, iframes, canvas text, or strict Content Security Policy. Page translation must handle dynamic content (MutationObserver) and must not break the page. Say clearly in the report which sites work and which do not.
- Rich chat editors (WhatsApp Web, Telegram Web) use contenteditable boxes and their own internal state. Writing into them is the hardest part and may be brittle. Plain text inputs and textareas come first.
- Translating the user's outgoing text means it goes out in their name. A wrong translation is a real risk. Safety without friction: show a small inline line under the box that displays what will be sent, with no click needed. Never press Send or Submit for the user. Never send automatically.
- Privacy: page text and typed text go to the model provider. Send only what is needed (visible text, or the text being typed). Never read passwords, payment fields, or fields the site marks as sensitive. Say in the UI, in one short line, that text is sent for translation.
- Secrets: provider API keys live only on a small backend proxy. No key in the extension bundle, storage or source. The extension calls the proxy; the proxy endpoint is config/env. Add basic abuse limits on the proxy.
- Language quality differs by language. Do not claim support for "all languages". Ship a short tested list and show it. We will test and report real results per language.
- Chrome's built-in Translator and Language Detector APIs may work on-device in recent Chrome. Check what is available and use it where it helps, with Gemini as the main engine for quality.
- Listening: start with the browser's built-in speech (SpeechSynthesis). Only add a hosted text-to-speech service if time allows and it is clearly better, and then use its current official text-to-speech docs, verified before use. Report which languages have a usable voice.

=== LOOK UP LIVE DOCS BEFORE CODING ===
Before Stage 0 is final, read the current official docs and quote the relevant excerpts or links in docs/ARCHITECTURE.md. Do not rely on memory and do not invent model IDs, parameters, language codes or API shapes. Verify the exact current model ID you use, its language support and rate limits. Starting points (check they are still current): Gemini API docs at https://ai.google.dev/gemini-api/docs , Chrome built-in AI Translator API on developer.chrome.com, Chrome extension Manifest V3 docs. If any doc contradicts this prompt, say so and ask me.

=== STAGED IMPLEMENTATION ===
Stage 0. Write docs/ARCHITECTURE.md first: where each piece runs (content script, service worker, popup, backend proxy), hosting target, what is configurable, what is local only. Wait for my OK on the plan before coding if any assumption could change the design.
Stage 1. Choose-once language popup (one control). Auto-translate page text for 3 plain test sites. Original site untouched; user can toggle back to original.
Stage 2. Persist the language. Auto-translate on navigation and dynamic content without prompts. Cache translations to cut cost and delay. Show a quiet loading state, no layout jumps.
Stage 3. Tap-to-listen for a selection or the page.
Stage 4. Writing: plain input and textarea on one test site. Inline "will send as" line. No auto-send.
Stage 5. Try one chat app (Telegram Web first). Report honestly what works, what breaks, and why. A partial result with a clear explanation is fine.
Stop after each stage with a short status. Mark every report: IN PROGRESS, BLOCKED, or DONE. Do not say DONE until the stage works in a real Chrome build I can load unpacked.

=== LANGUAGES ===
Make the language list one config file. Start with English plus the languages I choose at the start. Suggested test set: Chinese, Tamil, Hindi, Korean, Japanese. Test each and report real quality notes, including mixed-language and slang text, before listing it as supported.

=== STORY, TECH AND PITCH  ===
- One relatable persona from real life who is blocked by language on the web, no invented quotes or stats.
- Core tech test: the Gemini part must be visible in the first minute of the demo and should not be replaceable by Chrome's page translate alone. Label what is Gemini in the UI or demo.
- Draft a ~3 to 5 minute demo outline (hook, problem, narrated demo, why this is not just page translate, what v2 does). Draft the words only after the build works, for my review. Do not post anything publicly.
