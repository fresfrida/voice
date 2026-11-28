# Design direction: Voice

The Owner's direction: "as minimal and as intuitive (ie as little as human in the loop and more
YOLO) as possible". So there is no popup. The toolbar icon is the whole interface.

Values live in `src/ui/tokens.ts` (badge colours, copy keys). Use only those.

- **Mood:** calm, quiet, instant. One click does the obvious thing; nothing asks a question
  unless it truly cannot guess.
- **The icon:** a simple original mark (a speech wave inside a rounded square), ink blue
  `#1F3A5F` on transparent, at 16, 32, 48 and 128 px. No emoji, no gradient.
- **Signature element:** while speaking, the badge shows the language in its own script:
  "中文", "ID", "EN".

## Icon states

| State | Badge text | Badge colour | Tooltip (TENTATIVE) |
|---|---|---|---|
| Idle | none | none | "Voice: click to read this page aloud" |
| Working (extracting, generating) | "…" | `#B45309` (amber) | "Voice: getting the page ready…" |
| Speaking | "中文" / "ID" / "EN" | `#0F766E` (teal) | "Voice: reading in 中文 · Chinese, read aloud by ElevenLabs. Click to stop." |
| Can't tell the language | "?" | `#B45309` | "Voice: can't tell this page's language. Right-click the icon > Read as." |
| Error | "!" | `#B42318` (red) | "Voice: <short reason>. Click to try again." |
| Master switch off | "OFF" | `#6B665E` (grey) | "Voice is off: no audio, no API calls. Right-click > Voice on." |

While the free development voice is active, the speaking tooltip says "read aloud by Chrome
voice (dev)" instead of ElevenLabs, so it never claims ElevenLabs when it is not.

## Right-click menu on the icon (TENTATIVE copy)

- **Read as** ▸ Auto (detect) · 中文 · Chinese · Bahasa Indonesia · English
  (radio; remembered for this site)
- **Voice** ▸ the 2 to 3 voices for the current language (radio)
- **Voice on** (checkbox: the master switch)
