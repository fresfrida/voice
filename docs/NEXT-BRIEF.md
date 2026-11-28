Next Coder brief (brief 10), approved in content by the Owner for the next session: "update all documentations as it is with the brief10 and put as the next prompt for the Coder". Save the report outside the repo as `brief-10-instant-switch-report.md`.

Project: Voice (page reader)    Branch: `event/voice`
Objective: voice switching that feels instant and is never confusing, plus the Owner's final
  voice picks. The Owner, verbatim: "now the moving from one voice to another in the extension
  is not instant. it's a bit confusing, so we need to address that. use senior chrome extension
  engineer fix" and "podcaster-f-dj-2 rapper-hh-3 podcaster-m-dj-3 for the sweet f and m all 1".
Scope: picks; one-sentence chunks; switch from the current sentence as soon as the new voice
  is ready, with a short fade and clear feedback on the chip; drop word timestamps.
Out of scope: Inworld streaming endpoint, model change, docs other than listed (brief 11 does
  the full docs pass). Owner sets the deadline.
Working constraints: Claude Opus, HIGH effort. Time box 30 minutes (new session: no clock limit unless the Owner sets one). Keep
  `CHUNKED_PLAYBACK` as the revert switch.

Evidence
- Verified (code at d610e58): later chunks pack up to `CHUNK_LATER_MAX = 400` characters
  (`src/config/constants.ts:35`); on BBC, chunk 2 is 378 characters. A switch waits for the
  current chunk to end (`switchVoice`, `src/voice/inworld.ts:107`), so after a tap the old
  voice can keep talking for 20 to 40 seconds. That is the confusion.
- Verified (Coder's measurement): one Inworld sentence takes about 1.4 to 4.3 s with
  `timestampType: "WORD"` (`src/voice/inworld.ts:288`); Inworld's docs say alignment adds
  latency. `inworld.ts:332` already falls back to proportional timing without timestamps.
- Verified: all playback goes through one Web Audio graph in `src/offscreen/offscreen.ts:42`
  (`createMediaElementSource`), so a master `GainNode` can fade.
Premise and past decisions: supersedes "switch at the next chunk" (DECISIONS row from brief
  09); record a row quoting the Owner.
Size: medium-large (core playback). Layers: extension.
Easiest first try: unchanged.

1. Picks [Build]
   Where: `src/config/voices.ts`.
   Action: `podcaster-f` = its candidate 2; `podcaster-m` = candidate 3; `rapper` = candidate
     3; `sweet-f` and `sweet-m` stay on candidate 1.
   Done when: ids match those candidates.

2. One sentence per chunk, no timestamps [Build]
   Where: `src/config/constants.ts`, `src/voice/chunks.ts`, `src/voice/inworld.ts`.
   Action: every chunk is one sentence (merge sentences shorter than about 40 characters with
     the next; split a sentence longer than about 220 at a comma or space). Remove
     `timestampType` from requests; progress uses the proportional fallback. Keep 2 chunks
     synthesized ahead of playback.
   Done when: on the BBC text no chunk exceeds 220 characters; requests carry no
     `timestampType`.

3. Switch from the current sentence, fast and clear [Build]
   Where: `src/voice/inworld.ts`, `src/offscreen/offscreen.ts` (master gain, `fadeTo`),
     `src/shared/offscreen-messages.ts`, `src/background/orchestrator.ts`,
     `src/popup/components/voice-picker.ts`, `src/popup/view.ts`, `src/popup/popup.css`,
     `src/ui/tokens.ts`.
   Action: on a voice tap while playing:
     a) At once: the tapped chip shows selected with a small inline spinner, the footer names
        the new voice, the status line reads "Switching to <voice>…" (TENTATIVE). The old
        voice keeps playing (no silence).
     b) Request the current sentence (from its start) in the new voice at top priority, then
        the next one; abort any other pending requests and prefetches.
     c) When that audio is ready: fade the old voice out over about 120 ms, start the new voice
        at the start of the current sentence, fade in, continue. The spinner clears and the
        status returns to "Speaking".
     d) Cache hit: switch within about 150 ms, same fade.
     e) Taps while switching: the last tap wins; earlier pending switches are cancelled.
     f) If the new voice is not ready within 8 s, keep the old voice, clear the spinner, show
        "Couldn't switch voice. Try again." (TENTATIVE) in the status line.
     g) While paused: the switch applies on Play, starting at the paused sentence.
     Play/Pause stays enabled during a switch. Language changes use the same path.
   Done when: state check covers a)–g): no silence before the new audio is ready; new voice
     starts at the current sentence start; cache hit switch with 0 requests; last tap wins;
     timeout keeps the old voice; paused switch.

Optional / deferred: none.
Standards at risk: fail visibly (timeout message); layers (fade in offscreen only); cost (one
  extra sentence per switch, earlier requests aborted).
Stop and ask if: the fade needs a second `<audio>` element and breaks the Robot effect.
Verification: typecheck, build, `npm audit`, all state checks (chunked, whole-text revert,
  browser), key-leak check, a screenshot of the switching state (chip spinner + status). Owner
  steps, numbered, starting with "chrome://extensions > press ↻ on the Voice card": BBC → Play;
  tap Robot (spinner, old voice continues, then Robot from the current sentence within a few
  seconds); tap Podcaster F (fast, cached); tap Rapper then quickly Scary (Scary wins); Pause,
  tap Girlfriend, Play (starts in Girlfriend); Stop.
Git: commit in clear steps on `event/voice` and push it. No PR, merge, deploy or other
  branches.
Docs: docs/DECISIONS.md (row quoting the Owner), docs/ARCHITECTURE.md (switch behaviour,
  one-sentence chunks, no timestamps), docs/DESIGN.md (switching state). Nothing else.
Report back: per the Coder opener's report format, as `brief-10-instant-switch-report.md`.

Owner's standing rules (verbatim)

From the Owner's user-level instructions:

Standing rules (replace the old "do not commit unless asked" line):

1. Words: prompts, READMEs, essays, posts, messages - show me the exact text before it goes anywhere. My wording stays verbatim.
2. Code: commit freely, because we work iteratively and commits can be rolled back. Commits go on branches; main only changes through my merge approval.
3. Push and deploy: go ahead without asking when the purpose is checking the UI on a preview deployment. Production deploys: run checks first and give me a one-line heads-up of what is live.
4. No secrets in commits, ever (.env, keys, tokens).
5. Roll back with a revert commit, never force-push or rewrite history.
6. Data is not code: migrations, deletes, anything touching stored data gets flagged to me before running.
7. Making anything public (repo, site, page) needs my explicit yes.

From the build prompt (docs/BUILD-PROMPT.md):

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
