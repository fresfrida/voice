# Freeze drafts (TENTATIVE: the Owner approves every word before it goes anywhere)

## 1. README.md (replaces the one-line stub)

```markdown
# Voice

A Chrome extension that reads a web page aloud in its own language, with Inworld voices.

Open an article, click the Voice icon, press Play. Voice reads only the text a person sees
(headline and paragraphs, no menus, captions or hidden screen-reader labels), works out the
language, and speaks it.

## What it does

- **Five languages, detected automatically:** English, 中文 (Mandarin), Bahasa Melayu, தமிழ்
  (Tamil) and Bahasa Indonesia. Singapore's four official languages, plus Indonesian. If the
  guess is wrong, pick the language once and it is remembered for that site.
- **Player:** Play, Pause, Stop, a progress bar and speed (0.5×, 0.75×, 1×, 1.5×, 2×).
  Shortcut: Option+Shift+V (Alt+Shift+V) plays or pauses.
- **Seven voices by Inworld:** Scary, Robot and Rapper (fun), Podcaster F, Girlfriend,
  Podcaster M and Boyfriend (natural). All are original voices, not imitations of any
  character or person.
- **Fast start:** audio is made sentence by sentence, so it starts in about a second and
  voice changes happen at the next sentence.
- **One switch turns everything off:** no audio and no API calls.

## Tested on

- BBC News 中文 (Mandarin)
- Tamil Murasu (Tamil)
- Berita Harian Singapore (Malay; only the free opening paragraph)
- Antara (Indonesian)
- Wikipedia (English)

Other sites may work; these are the ones checked.

## Run it locally

1. `npm install`
2. Create `.env.local` with `INWORLD_API_KEY=<your Inworld key>` (git-ignored).
3. `npm run build`
4. Chrome > `chrome://extensions` > Developer mode > Load unpacked > choose `dist/`.

## Honest limits

- This is a hackathon build for a local demo. The API key is bundled into the built extension,
  so anyone with the files could read it. Before sharing it, the key must move behind a small
  server.
- Text is sent to Inworld to make the audio.

Built at the AI Voice Hackathon, 28 Nov 2026.
```

## 2. Pitch, 3 lines

One click, and any article speaks to you in its own language, in a voice you choose, by Inworld.
Built for the many people who read a language but cannot always listen to it, with busy or tired
eyes: Singapore's four official languages and Indonesian, auto-detected.
Pick a radio-DJ Podcaster for the news, Girlfriend or Boyfriend for a softer read, or Robot, Scary and Rapper just for fun, at any speed.

## 3. Pull request: event/voice → main

Title: Voice: read any page aloud in its own language with Inworld voices

Body:
What: a Chrome MV3 extension. Player popup (play, pause, stop, speed 0.5× to 2×, language,
on/off), visible-text extraction, language detection for en, zh, ms, ta and id, seven Inworld
voices (Robot effect in the offscreen player), sentence-by-sentence synthesis, Chrome's free voice for
development.
Why: the AI Voice Hackathon build (28 Nov 2026); Inworld is the judged voice technology.
How checked: typecheck, build and npm audit on a clean clone of every brief; logic state
checks with fake Chrome and Inworld; headless real-Chrome extraction checks on the named
sites; the Owner listened in Chrome to every flow (confirm before sending: Inworld playback, speed and effects still to be heard).
Known limits: the API key is bundled (local demo only); extraction proven on the named sites.
